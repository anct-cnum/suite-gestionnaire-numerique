import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { PrismaStructureFusionRepository } from './PrismaStructureFusionRepository'
import { contexteJournalisationMin } from './shared/contexteJournalisationMin'
import {
  creerSchemaCoopPostBascule,
  creerUnDepartement,
  creerUneGouvernance,
  creerUnePersonne,
  creerUnePersonneAffectation,
  creerUneRegion,
  creerUneStructure,
  creerUnGroupement,
  creerUnMembre,
  creerUnUtilisateur,
  referencesCoopVers,
} from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'

// Survivante = canonique (INSEE) ; absorbée = antenne. Ids/codes dédiés ; nettoyage manuel.
const SURVIVANTE = 990021
const ABSORBEE = 990022
const REGION = 'TV'
const DEPT = '993'
const GROUPEMENT = 990041
const AUTRE_GROUPEMENT = 990042
const MEMBRE = 'fusion-test-membre'
const COOP_ID = '44444444-4444-4444-4444-444444444444'
const COOP_ID_SURVIVANTE = '55555555-5555-5555-5555-555555555555'
const TP_ID_SURVIVANTE = 990031
const TP_ID_ABSORBEE = 990032
const SSO_ACTEUR = 'test-2502-sso'

let personnesCreees: Array<number> = []

describe('fusion de structures (repository Prisma)', () => {
  // Sérialise les fichiers de tests qui matérialisent le schéma coop (verrou tenu par la connexion
  // unique du worker, connection_limit=1) : le DROP SCHEMA de nettoyer() ne doit pas s'exécuter
  // pendant qu'un autre fichier (loader statistiques, données structure) utilise ces tables.
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    // Le schéma source est hors Prisma (migration externe) : provisionné pour la base de test, comme dans
    // journalisationMin.test (l'ordre des fichiers est aléatoire).
    await prisma.$executeRaw`CREATE SCHEMA IF NOT EXISTS source`
    await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS source.min__evenements (
      id BIGSERIAL PRIMARY KEY,
      run_id TEXT NOT NULL,
      ingested_at TIMESTAMPTZ DEFAULT now(),
      source_key TEXT NOT NULL,
      donnee JSONB NOT NULL
    )`
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await nettoyer()
  })

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it('déplace les notions (ids de source inclus), balaie les FK résiduelles, soft-delete l’absorbée et préserve les champs de la survivante', async () => {
    // GIVEN une survivante canonique (APE 84.11Z) et une absorbée antenne portant membre, coop et une
    // affectation source='min' (résiduelle, hors notions).
    await seedBase()
    await creerUneStructure({
      code_activite_principale: '84.11Z',
      id: SURVIVANTE,
      nom: 'SURVIVANTE',
      siret: '99002100000001',
    })
    await creerUneStructure({
      code_activite_principale: '99.99Z',
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
      structure_coop_id: COOP_ID,
    })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: ABSORBEE })
    await affecter(ABSORBEE, 'coop')
    await affecter(ABSORBEE, 'min')

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(structureIdDuMembre()).resolves.toBe(SURVIVANTE)
    await expect(coopIdDe(SURVIVANTE)).resolves.toBe(COOP_ID) // id de source transféré
    await expect(apeDe(SURVIVANTE)).resolves.toBe('84.11Z') // champ descriptif de la survivante intact
    await expect(nbAffectations(ABSORBEE)).resolves.toBe(0) // coop ET source='min' déplacées
    await expect(nbAffectations(SURVIVANTE)).resolves.toBe(2)
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(true)
    await expect(dernierAuditReussi()).resolves.toMatchObject({ moved_identifiers: { siret: '99002100000002' } })
  })

  // #2502 RG1 à RG3 : le rattachement actif (detache_le NULL) l'emporte ; sans rattachement actif, la survivante
  // garde sa ligne, sinon elle reprend celle de l'absorbée, pour l'historique. L'absorbée, supprimée, est détachée
  // de son réseau : aucune ligne active ne reste sur une structure supprimée.
  it.each([
    {
      absorbee: actif(GROUPEMENT, 'import'),
      absorbeeApres: detacheeParLaFusion(GROUPEMENT, 'import'),
      attendu: actif(GROUPEMENT, 'import'),
      intention: 'T1 : absorbée rattachée, survivante sans ligne : la survivante est rattachée avec son origine',
      survivante: [],
    },
    {
      absorbee: actif(GROUPEMENT, 'import'),
      absorbeeApres: detacheeParLaFusion(GROUPEMENT, 'import'),
      attendu: actif(GROUPEMENT, 'import'),
      intention: 'T2 : absorbée rattachée, survivante détachée d’un autre réseau : la survivante est rattachée',
      survivante: [detache(AUTRE_GROUPEMENT, 'manuel')],
    },
    {
      absorbee: actif(GROUPEMENT, 'import'),
      absorbeeApres: detacheeParLaFusion(GROUPEMENT, 'import'),
      attendu: actif(GROUPEMENT, 'manuel'),
      intention: 'T3 : les deux rattachées au même réseau : la survivante garde le sien',
      survivante: [actif(GROUPEMENT, 'manuel')],
    },
    {
      absorbee: detache(GROUPEMENT, 'import'),
      absorbeeApres: detache(GROUPEMENT, 'import'),
      attendu: actif(AUTRE_GROUPEMENT, 'manuel'),
      intention: 'survivante seule rattachée : elle garde son réseau',
      survivante: [actif(AUTRE_GROUPEMENT, 'manuel')],
    },
    {
      absorbee: detache(GROUPEMENT, 'import'),
      absorbeeApres: detache(GROUPEMENT, 'import'),
      attendu: detache(AUTRE_GROUPEMENT, 'manuel'),
      intention: 'aucune rattachée, la survivante a une ligne : elle la garde',
      survivante: [detache(AUTRE_GROUPEMENT, 'manuel')],
    },
    {
      absorbee: detache(GROUPEMENT, 'import'),
      absorbeeApres: detache(GROUPEMENT, 'import'),
      attendu: detache(GROUPEMENT, 'import'),
      intention: 'aucune rattachée, la survivante sans ligne : elle reprend celle de l’absorbée',
      survivante: [],
    },
  ])('rattachement au réseau, $intention', async ({ absorbee, absorbeeApres, attendu, survivante }) => {
    // GIVEN
    await creerDeuxReseaux()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })
    // La ligne de la survivante est créée d'abord : les lignes lues ne doivent pas être prises dans leur ordre.
    await Promise.all(survivante.map(async (rattachement) => rattacher(SURVIVANTE, rattachement)))
    await rattacher(ABSORBEE, absorbee)

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(rattachementDe(SURVIVANTE)).resolves.toStrictEqual(attendu)
    await expect(rattachementDe(ABSORBEE)).resolves.toStrictEqual(absorbeeApres)
  })

  it('refuse la fusion de deux structures rattachées à deux réseaux différents, sans rien écrire (T4)', async () => {
    // GIVEN l'absorbée porte un membre, pour vérifier qu'aucune notion n'a bougé.
    await seedBase()
    await creerDeuxReseaux()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: ABSORBEE })
    await rattacher(ABSORBEE, actif(GROUPEMENT, 'import'))
    await rattacher(SURVIVANTE, actif(AUTRE_GROUPEMENT, 'manuel'))

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('structuresRattacheesADeuxReseaux')
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(false)
    await expect(structureIdDuMembre()).resolves.toBe(ABSORBEE)
    await expect(rattachementDe(ABSORBEE)).resolves.toStrictEqual(actif(GROUPEMENT, 'import'))
    await expect(rattachementDe(SURVIVANTE)).resolves.toStrictEqual(actif(AUTRE_GROUPEMENT, 'manuel'))
    await expect(dernierAuditReussi()).resolves.toBeUndefined()
  })

  it('le groupement dont l’absorbée est la structure de rattachement désigne la survivante (T7)', async () => {
    // GIVEN
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })
    await creerDeuxReseaux({ structurePorteuseId: ABSORBEE })

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(structuresDeRattachement()).resolves.toStrictEqual([SURVIVANTE, SURVIVANTE])
  })

  it('journalise le report du rattachement au réseau et de la structure de rattachement (RG6)', async () => {
    // GIVEN un acteur connu : sans acteur résolu, la journalisation n'écrit rien.
    await creerUnUtilisateur({ ssoEmail: 'acteur.2502@example.com', ssoId: SSO_ACTEUR })
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })
    await creerUnGroupement({ id: GROUPEMENT, nom: 'Réseau fusion', type: 'grand_reseau' })
    await creerUnGroupement({
      id: AUTRE_GROUPEMENT,
      nom: 'Autre réseau fusion',
      structurePorteuseId: ABSORBEE,
      type: 'grand_reseau',
    })
    await rattacher(ABSORBEE, actif(GROUPEMENT, 'import'))
    await rattacher(SURVIVANTE, detache(AUTRE_GROUPEMENT, 'manuel'))

    // WHEN
    const runId = await journalise(fusionner)

    // THEN
    const evenements = await prisma.$queryRaw<ReadonlyArray<Readonly<Record<string, unknown>>>>`
      SELECT source_key, donnee->>'action' AS action, donnee->>'entity_id' AS entity_id, donnee->'value' AS valeur
      FROM source.min__evenements
      WHERE run_id = ${runId} AND source_key IN ('main.groupement', 'main.groupement_structure')
      ORDER BY id
    `
    expect(evenements).toStrictEqual([
      {
        action: 'update',
        entity_id: String(SURVIVANTE),
        source_key: 'main.groupement_structure',
        valeur: {
          new: { detache_le: null, groupement_id: GROUPEMENT, origine: 'import' },
          old: { detache_le: '1970-01-01T00:00:00', groupement_id: AUTRE_GROUPEMENT, origine: 'manuel' },
        },
      },
      {
        action: 'update',
        entity_id: String(ABSORBEE),
        source_key: 'main.groupement_structure',
        valeur: { new: { detache_le: expect.any(String) as string }, old: { detache_le: null } },
      },
      {
        action: 'update',
        entity_id: String(AUTRE_GROUPEMENT),
        source_key: 'main.groupement',
        valeur: { new: { structure_porteuse_id: SURVIVANTE }, old: { structure_porteuse_id: ABSORBEE } },
      },
    ])
  })

  it('journalise la création du rattachement de la survivante qui n’en avait pas (RG6)', async () => {
    // GIVEN
    await creerUnUtilisateur({ ssoEmail: 'acteur.2502@example.com', ssoId: SSO_ACTEUR })
    await creerDeuxReseaux()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })
    await rattacher(ABSORBEE, actif(GROUPEMENT, 'import'))

    // WHEN
    const runId = await journalise(fusionner)

    // THEN
    const evenements = await prisma.$queryRaw<ReadonlyArray<Readonly<Record<string, unknown>>>>`
      SELECT donnee->>'action' AS action, donnee->>'entity_id' AS entity_id,
        donnee->'value'->>'groupement_id' AS groupement_id
      FROM source.min__evenements WHERE run_id = ${runId} AND source_key = 'main.groupement_structure'
    `
    expect(evenements).toStrictEqual([
      { action: 'create', entity_id: String(SURVIVANTE), groupement_id: String(GROUPEMENT) },
      { action: 'update', entity_id: String(ABSORBEE), groupement_id: null },
    ])
  })

  it('refuse de fusionner une canonique (INSEE) dans une antenne', async () => {
    // GIVEN survivante antenne, absorbée canonique (pas de denomination_antenne).
    await seedBase()
    await creerUneStructure({
      denomination_antenne: 'Antenne survivante',
      id: SURVIVANTE,
      nom: 'SURVIVANTE',
      siret: '99002100000001',
    })
    await creerUneStructure({ id: ABSORBEE, nom: 'ABSORBEE-CANONIQUE', siret: '99002100000002' })

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('fusionImpossibleCanoniqueDansAntenne')
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(false)
  })

  it('autorise la fusion d’une canonique (INSEE) dans une autre canonique', async () => {
    // GIVEN survivante ET absorbée canoniques (deux SIRET distincts, doublon inter-SIRET).
    await seedBase()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({ id: ABSORBEE, nom: 'ABSORBEE-CANONIQUE', siret: '99002100000002' })

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(true)
  })

  it('abandonne l’uuid coop de l’absorbée (sans échec) quand la survivante porte déjà le sien, et le trace', async () => {
    // GIVEN survivante et absorbée portent chacune un structure_coop_id différent : depuis la bascule
    // ADR-002 l'uuid n'est plus un vecteur de resync — plus de blocage, la survivante garde le sien.
    await seedBase()
    await creerUneStructure({
      id: SURVIVANTE,
      nom: 'SURVIVANTE',
      siret: '99002100000001',
      structure_coop_id: COOP_ID_SURVIVANTE,
    })
    await creerUneStructure({
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
      structure_coop_id: COOP_ID,
    })

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(coopIdDe(SURVIVANTE)).resolves.toBe(COOP_ID_SURVIVANTE)
    await expect(coopIdDe(ABSORBEE)).resolves.toBeNull()
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(true)
    await expect(dernierAuditReussi()).resolves.toMatchObject({ moved_identifiers: { structure_coop_id: COOP_ID } })
  })

  it('refuse la fusion en cas de collision d’id de source (idposte) et ne supprime pas l’absorbée', async () => {
    // GIVEN survivante et absorbée portent chacune un structure_tp_id différent (id-poste resynchronise
    // toujours par cet id : le blocage reste).
    await seedBase()
    await creerUneStructure({
      id: SURVIVANTE,
      nom: 'SURVIVANTE',
      siret: '99002100000001',
      structure_tp_id: TP_ID_SURVIVANTE,
    })
    await creerUneStructure({
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
      structure_tp_id: TP_ID_ABSORBEE,
    })

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('collisionIdentifiantSource')
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(false)
  })

  it('repointe les références coop (activites, employes_structures) vers la survivante quand les colonnes de la bascule existent', async () => {
    // GIVEN le schéma coop post-bascule ADR-002 (colonnes int dual-write) avec des lignes pointant l'absorbée.
    await seedBase()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
    })
    await creerSchemaCoopPostBascule(ABSORBEE)

    // WHEN
    const result = await fusionner()

    // THEN
    expect(result).toBe('OK')
    await expect(referencesCoopVers(SURVIVANTE)).resolves.toStrictEqual({ activites: 2, employesStructures: 1 })
    await expect(referencesCoopVers(ABSORBEE)).resolves.toStrictEqual({ activites: 0, employesStructures: 0 })
    await expect(dernierAuditReussi()).resolves.toMatchObject({
      moved_identifiers: { coop_activites_repointees: 2, coop_employes_structures_repointes: 1 },
    })
  })

  it('laisse remonter une erreur technique, journalise l’échec et ne modifie rien', async () => {
    // GIVEN le repointage coop refusé par la base, comme en prod (#2390) : un trigger des compteurs
    // coop écrivait dans une table où le rôle de MIN n'a que la lecture.
    await seedBase()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
    })
    await creerSchemaCoopPostBascule(ABSORBEE)
    await refuserLesEcrituresSurLesActivitesCoop()

    // WHEN
    const fusion = fusionner()

    // THEN
    await expect(fusion).rejects.toThrow('permission denied for table mediateurs')
    await expect(dernierAuditEchoue()).resolves.toMatchObject({
      error_message: expect.stringContaining('permission denied for table mediateurs') as string,
    })
    await expect(estSupprimee(ABSORBEE)).resolves.toBe(false)
    await expect(referencesCoopVers(ABSORBEE)).resolves.toStrictEqual({ activites: 2, employesStructures: 1 })
  })

  it('accorde à la transaction un délai au-delà des 5 s par défaut de Prisma (repointage coop lent en prod)', async () => {
    // GIVEN deux structures à fusionner ; en prod, les triggers des compteurs coop déclenchés par le
    // repointage de milliers d'activités ont porté la transaction à 13 s.
    await seedBase()
    await creerUneStructure({ id: SURVIVANTE, nom: 'SURVIVANTE', siret: '99002100000001' })
    await creerUneStructure({
      denomination_antenne: 'Antenne absorbée',
      id: ABSORBEE,
      nom: 'ABSORBEE',
      siret: '99002100000002',
    })
    const transaction = vi.spyOn(prisma, '$transaction')

    // WHEN
    await fusionner()

    // THEN
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { timeout: 300_000 })
  })

  it('retourne structureIntrouvable quand la survivante n’existe pas', async () => {
    // GIVEN seule l'absorbée existe.
    await seedBase()
    await creerUneStructure({ denomination_antenne: 'Antenne', id: ABSORBEE, nom: 'ABSORBEE', siret: '99002100000002' })

    // WHEN
    const result = await new PrismaStructureFusionRepository().fusionner({
      idAbsorbee: ABSORBEE,
      idSurvivante: 999999,
      parUtilisateur: 1,
    })

    // THEN
    expect(result).toBe('structureIntrouvable')
  })
})

async function fusionner(): Promise<string> {
  return new PrismaStructureFusionRepository().fusionner({
    idAbsorbee: ABSORBEE,
    idSurvivante: SURVIVANTE,
    parUtilisateur: 1,
  })
}

async function seedBase(): Promise<void> {
  await creerUneRegion({ code: REGION, nom: 'Région de test fusion' })
  await creerUnDepartement({ code: DEPT, nom: 'Département de test fusion', regionCode: REGION })
  await creerUneGouvernance({ departementCode: DEPT })
}

async function affecter(structureId: number, source: string): Promise<void> {
  const personneId = await creerUnePersonne()
  personnesCreees.push(personneId)
  await creerUnePersonneAffectation({
    personne_id: personneId,
    source,
    structure_id: structureId,
    type: 'structure_emploi',
  })
}

async function structureIdDuMembre(): Promise<number | undefined> {
  const membre = await prisma.membreRecord.findUnique({ where: { id: MEMBRE } })
  return membre?.structureId
}

async function coopIdDe(id: number): Promise<null | string> {
  const structure = await prisma.main_structure_administrative.findUnique({ where: { id } })
  return structure?.structure_coop_id ?? null
}

async function apeDe(id: number): Promise<null | string> {
  const structure = await prisma.main_structure_administrative.findUnique({ where: { id } })
  return structure?.code_activite_principale ?? null
}

async function nbAffectations(structureId: number): Promise<number> {
  return prisma.main_personne_affectations_emploi.count({ where: { structure_administrative_id: structureId } })
}

async function estSupprimee(id: number): Promise<boolean> {
  const structure = await prisma.main_structure_administrative.findUnique({ where: { id } })
  return structure?.deleted_at != null
}

async function refuserLesEcrituresSurLesActivitesCoop(): Promise<void> {
  await prisma.$executeRaw`
    CREATE FUNCTION coop.refuser_ecriture() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      RAISE insufficient_privilege USING MESSAGE = 'permission denied for table mediateurs';
    END $$
  `
  await prisma.$executeRaw`
    CREATE TRIGGER refuser_ecriture AFTER UPDATE ON coop.activites
    FOR EACH STATEMENT EXECUTE FUNCTION coop.refuser_ecriture()
  `
}

async function dernierAuditEchoue(): Promise<Record<string, unknown> | undefined> {
  const lignes = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    SELECT error_message FROM audit.structure_merge_log
    WHERE status = 'FAILURE' AND dag_id = 'min-ui' AND winner_id = ${SURVIVANTE} AND loser_id = ${ABSORBEE}
    ORDER BY id DESC LIMIT 1
  `
  return lignes.at(0)
}

async function dernierAuditReussi(): Promise<Record<string, unknown> | undefined> {
  const lignes = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    SELECT moved_identifiers FROM audit.structure_merge_log
    WHERE status = 'SUCCESS' AND dag_id = 'min-ui' AND winner_id = ${SURVIVANTE} AND loser_id = ${ABSORBEE}
    ORDER BY id DESC LIMIT 1
  `
  return lignes.at(0)
}

type Rattachement = Readonly<{ detacheLe: Date | null; groupementId: number; origine: string }>

function actif(groupementId: number, origine: string): Rattachement {
  return { detacheLe: null, groupementId, origine }
}

function detache(groupementId: number, origine: string): Rattachement {
  return { detacheLe: epochTime, groupementId, origine }
}

function detacheeParLaFusion(groupementId: number, origine: string): Rattachement {
  return { detacheLe: expect.any(Date) as Date, groupementId, origine }
}

async function creerDeuxReseaux(override?: Readonly<{ structurePorteuseId: number }>): Promise<void> {
  await creerUnGroupement({ ...override, id: GROUPEMENT, nom: 'Réseau fusion', type: 'grand_reseau' })
  await creerUnGroupement({ ...override, id: AUTRE_GROUPEMENT, nom: 'Autre réseau fusion', type: 'grand_reseau' })
}

async function rattacher(structureAdministrativeId: number, rattachement: Rattachement): Promise<void> {
  await prisma.groupementStructureRecord.create({ data: { ...rattachement, structureAdministrativeId } })
}

async function rattachementDe(structureAdministrativeId: number): Promise<null | Rattachement> {
  return prisma.groupementStructureRecord.findUnique({
    select: { detacheLe: true, groupementId: true, origine: true },
    where: { structureAdministrativeId },
  })
}

async function structuresDeRattachement(): Promise<ReadonlyArray<null | number>> {
  const groupements = await prisma.groupementRecord.findMany({
    orderBy: { id: 'asc' },
    where: { id: { in: [GROUPEMENT, AUTRE_GROUPEMENT] } },
  })
  return groupements.map(({ structurePorteuseId }) => structurePorteuseId)
}

async function journalise(ecrire: () => Promise<unknown>): Promise<string> {
  const runId = `test-2502-${randomUUID()}`
  await contexteJournalisationMin.run(
    {
      actorId: undefined,
      bufferTransaction: null,
      clientTransaction: null,
      ouverteAuxGroupements: false,
      async resoudreSub() {
        return Promise.resolve(SSO_ACTEUR)
      },
      runId,
    },
    ecrire
  )
  return runId
}

async function nettoyer(): Promise<void> {
  // On supprime le schéma coop matérialisé : les autres fichiers de tests qui l'utilisent
  // (PrismaStatistiquesCoopLoader, PrismaDonneesStructureLoader) le recréent dans leur beforeAll.
  await prisma.$executeRaw`DROP SCHEMA IF EXISTS coop CASCADE`
  await prisma.$executeRaw`
    DELETE FROM audit.structure_merge_log
    WHERE winner_id IN (${SURVIVANTE}, ${ABSORBEE}) OR loser_id IN (${SURVIVANTE}, ${ABSORBEE})
  `
  await prisma.groupementStructureRecord.deleteMany({
    where: { groupementId: { in: [GROUPEMENT, AUTRE_GROUPEMENT] } },
  })
  await prisma.groupementRecord.deleteMany({ where: { id: { in: [GROUPEMENT, AUTRE_GROUPEMENT] } } })
  await prisma.utilisateurRecord.deleteMany({ where: { ssoId: SSO_ACTEUR } })
  await prisma.main_personne_affectations_emploi.deleteMany({
    where: { structure_administrative_id: { in: [SURVIVANTE, ABSORBEE] } },
  })
  await prisma.membreRecord.deleteMany({ where: { structureId: { in: [SURVIVANTE, ABSORBEE] } } })
  if (personnesCreees.length > 0) {
    await prisma.personne.deleteMany({ where: { id: { in: personnesCreees } } })
    personnesCreees = []
  }
  await prisma.main_structure_administrative.deleteMany({ where: { id: { in: [SURVIVANTE, ABSORBEE] } } })
  await prisma.gouvernanceRecord.deleteMany({ where: { departementCode: DEPT } })
  await prisma.departementRecord.deleteMany({ where: { code: DEPT } })
  await prisma.regionRecord.deleteMany({ where: { code: REGION } })
}
