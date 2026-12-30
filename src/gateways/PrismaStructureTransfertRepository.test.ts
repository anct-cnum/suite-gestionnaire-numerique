import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { PrismaStructureTransfertRepository } from './PrismaStructureTransfertRepository'
import {
  creerSchemaCoopPostBascule,
  creerUnContact,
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
import { NotionCle } from '@/use-cases/commands/TransfererNotionsStructure'

// Ids/codes dédiés (le repository ouvre sa PROPRE transaction qui commit ; on nettoie à la main).
const SOURCE = 990011
const CIBLE = 990012
const REGION = 'TU'
const DEPT = '992'
const MEMBRE = 'transfert-notions-source'
const COOP_ID_SOURCE = '11111111-1111-1111-1111-111111111111'
const AC_ID_SOURCE = '22222222-2222-2222-2222-222222222222'
const COOP_ID_CIBLE = '33333333-3333-3333-3333-333333333333'
const TP_ID_SOURCE = 880011
const TP_ID_CIBLE = 880012
const RESEAU = 990051
const AUTRE_RESEAU = 990052

let personnesCreees: Array<number> = []

describe('transfert des notions d’une structure (repository Prisma)', () => {
  // Sérialise les fichiers de tests qui matérialisent le schéma coop (verrou tenu par la connexion
  // unique du worker, connection_limit=1) : le DROP SCHEMA de nettoyer() ne doit pas s'exécuter
  // pendant qu'un autre fichier utilise ces tables.
  beforeAll(async () => prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`)

  afterEach(async () => {
    vi.restoreAllMocks()
    await nettoyer()
  })

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it('transfère les notions portées, déplace les ids scalaires, vide la source et la soft-delete', async () => {
    // GIVEN une source portant les 6 notions (idposte/coop/ac via affectations + ids scalaires).
    await seedBase()
    await creerUneStructure({
      id: SOURCE,
      nb_mandats_ac: 4,
      nom: 'Structure transfert notions source',
      siret: '99001100000001',
      structure_ac_id: AC_ID_SOURCE,
      structure_coop_id: COOP_ID_SOURCE,
      structure_tp_id: TP_ID_SOURCE,
    })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: SOURCE })
    // isSupprime pour rester invisible des requêtes de listing des autres fichiers de test
    // (les données de ce fichier sont commitées, cf. commentaire en tête).
    await creerUnUtilisateur({
      isSupprime: true,
      ssoEmail: 'tn.user@example.com',
      ssoId: 'tn-user',
      structureId: SOURCE,
    })
    await lierContact(SOURCE)
    await affecter(SOURCE, 'coop')
    await affecter(SOURCE, 'idposte')
    await affecter(SOURCE, 'aidants-connect')

    // WHEN on transfère les 5 notions.
    const result = await transferer(['aidantsConnect', 'contacts', 'coop', 'idposte', 'membre'])

    // THEN la source est vidée puis supprimée, et la cible porte les 3 ids scalaires.
    expect(result).toBe('OK')
    await expect(structureIdDuMembre()).resolves.toBe(CIBLE)
    await expect(idsScalaires(CIBLE)).resolves.toStrictEqual({
      ac: AC_ID_SOURCE,
      coop: COOP_ID_SOURCE,
      mandats: 4,
      tp: TP_ID_SOURCE,
    })
    await expect(idsScalaires(SOURCE)).resolves.toStrictEqual({ ac: null, coop: null, mandats: null, tp: null })
    await expect(estSupprimee(SOURCE)).resolves.toBe(true)
    await expect(nombreAudits()).resolves.toBe(1)
  })

  it('transfert partiel : ne déplace que la notion choisie et conserve la source non supprimée', async () => {
    // GIVEN une source portant coop ET un membre.
    await seedBase()
    await creerUneStructure({
      id: SOURCE,
      nom: 'Structure transfert notions source',
      siret: '99001100000001',
      structure_coop_id: COOP_ID_SOURCE,
    })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: SOURCE })
    await affecter(SOURCE, 'coop')

    // WHEN on ne transfère que coop.
    const result = await transferer(['coop'])

    // THEN coop est déplacé, le membre reste sur la source, qui n'est pas supprimée.
    expect(result).toBe('OK')
    await expect(idsScalaires(CIBLE)).resolves.toMatchObject({ coop: COOP_ID_SOURCE })
    await expect(idsScalaires(SOURCE)).resolves.toMatchObject({ coop: null })
    await expect(structureIdDuMembre()).resolves.toBe(SOURCE)
    await expect(estSupprimee(SOURCE)).resolves.toBe(false)
  })

  it('refuse en cas de collision d’id scalaire (idposte) et ne modifie rien', async () => {
    // GIVEN source et cible portent chacune un structure_tp_id différent (id-poste resynchronise
    // toujours par cet id : le blocage reste, contrairement à l'uuid coop).
    await seedBase()
    await creerUneStructure({ id: SOURCE, siret: '99001100000001', structure_tp_id: TP_ID_SOURCE })
    await creerUneStructure({ id: CIBLE, siret: '99001100000002', structure_tp_id: TP_ID_CIBLE })

    // WHEN
    const result = await transferer(['idposte'])

    // THEN
    expect(result).toBe('collisionIdentifiantSource')
    await expect(idsScalaires(SOURCE)).resolves.toMatchObject({ tp: TP_ID_SOURCE })
    await expect(nombreAudits()).resolves.toBe(0)
  })

  it('abandonne l’uuid coop de la source (sans échec) quand la cible porte déjà le sien', async () => {
    // GIVEN source et cible portent chacune un structure_coop_id différent : depuis la bascule
    // ADR-002 l'uuid n'est plus un vecteur de resync — la cible garde le sien.
    await seedBase()
    await creerUneStructure({ id: SOURCE, siret: '99001100000001', structure_coop_id: COOP_ID_SOURCE })
    await creerUneStructure({ id: CIBLE, siret: '99001100000002', structure_coop_id: COOP_ID_CIBLE })
    await affecter(SOURCE, 'coop')

    // WHEN
    const result = await transferer(['coop'])

    // THEN l'affectation est déplacée, l'uuid de la source est abandonné, la cible garde le sien.
    expect(result).toBe('OK')
    await expect(idsScalaires(SOURCE)).resolves.toMatchObject({ coop: null })
    await expect(idsScalaires(CIBLE)).resolves.toMatchObject({ coop: COOP_ID_CIBLE })
    await expect(nombreAudits()).resolves.toBe(1)
  })

  it('refuse en cas de collision de membre sur la même gouvernance', async () => {
    // GIVEN source et cible déjà membres de la même gouvernance.
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: SOURCE })
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: 'transfert-notions-cible', structureId: CIBLE })

    // WHEN
    const result = await transferer(['membre'])

    // THEN
    expect(result).toBe('collisionMembreGouvernance')
    await expect(structureIdDuMembre()).resolves.toBe(SOURCE)
  })

  it('reporte le rattachement et la structure de rattachement de la source supprimée en fin de transfert sur la cible (T5)', async () => {
    // GIVEN une source qui ne porte qu'un contact (donc vidée par le transfert), rattachée au réseau et structure
    // de rattachement de ce réseau.
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnReseau(RESEAU, { structurePorteuseId: SOURCE })
    await rattacher(SOURCE, RESEAU)
    await lierContact(SOURCE)

    // WHEN
    const result = await transferer(['contacts'])

    // THEN
    expect(result).toBe('OK')
    await expect(estSupprimee(SOURCE)).resolves.toBe(true)
    await expect(reseauActifDe(SOURCE)).resolves.toBeUndefined()
    await expect(reseauActifDe(CIBLE)).resolves.toBe(RESEAU)
    await expect(structureDeRattachementDu(RESEAU)).resolves.toBe(CIBLE)
  })

  it('laisse son rattachement et sa structure de rattachement à la source non supprimée, la cible inchangée (T6)', async () => {
    // GIVEN une source qui garde un membre après le transfert de ses contacts.
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnReseau(RESEAU, { structurePorteuseId: SOURCE })
    await rattacher(SOURCE, RESEAU)
    await creerUnMembre({ gouvernanceDepartementCode: DEPT, id: MEMBRE, structureId: SOURCE })
    await lierContact(SOURCE)

    // WHEN
    const result = await transferer(['contacts'])

    // THEN
    expect(result).toBe('OK')
    await expect(estSupprimee(SOURCE)).resolves.toBe(false)
    await expect(reseauActifDe(SOURCE)).resolves.toBe(RESEAU)
    await expect(reseauActifDe(CIBLE)).resolves.toBeUndefined()
    await expect(structureDeRattachementDu(RESEAU)).resolves.toBe(SOURCE)
  })

  it('refuse le transfert qui supprimerait une source rattachée à un autre réseau que la cible, sans rien écrire', async () => {
    // GIVEN
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await creerUnReseau(RESEAU)
    await creerUnReseau(AUTRE_RESEAU)
    await rattacher(SOURCE, RESEAU)
    await rattacher(CIBLE, AUTRE_RESEAU)
    await lierContact(SOURCE)

    // WHEN
    const result = await transferer(['contacts'])

    // THEN
    expect(result).toBe('structuresRattacheesADeuxReseaux')
    await expect(estSupprimee(SOURCE)).resolves.toBe(false)
    await expect(nombreDeContactsDe(SOURCE)).resolves.toBe(1)
    await expect(reseauActifDe(SOURCE)).resolves.toBe(RESEAU)
    await expect(reseauActifDe(CIBLE)).resolves.toBe(AUTRE_RESEAU)
    await expect(nombreAudits()).resolves.toBe(0)
  })

  it('laisse remonter une erreur technique au lieu de la transformer en échec métier', async () => {
    // GIVEN
    vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(new Error('connexion à la base perdue'))

    // WHEN
    const transfert = transferer(['contacts'])

    // THEN
    await expect(transfert).rejects.toThrow('connexion à la base perdue')
  })

  it('repointe les activités coop de la source vers la cible quand la notion coop est transférée', async () => {
    // GIVEN une source portant la notion coop et des activités coop (schéma post-bascule ADR-002).
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await affecter(SOURCE, 'coop')
    await creerSchemaCoopPostBascule(SOURCE)

    // WHEN
    const result = await transferer(['coop'])

    // THEN les activités suivent les médiateurs, et le repointage est tracé dans le journal.
    expect(result).toBe('OK')
    await expect(referencesCoopVers(CIBLE)).resolves.toStrictEqual({ activites: 2, employesStructures: 1 })
    await expect(referencesCoopVers(SOURCE)).resolves.toStrictEqual({ activites: 0, employesStructures: 0 })
    await expect(dernierAudit()).resolves.toMatchObject({
      moved_identifiers: { coop_activites_repointees: 2, coop_employes_structures_repointes: 1 },
    })
  })

  it('repointe par lots toutes les activités coop quand elles dépassent la taille d’un lot', async () => {
    // GIVEN une source portant 2 502 activités coop : en une seule instruction, les triggers des
    // compteurs coop ont un coût non linéaire (plus de 2 min pour 56 000 activités).
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await affecter(SOURCE, 'coop')
    await creerSchemaCoopPostBascule(SOURCE)
    await prisma.$executeRaw`
      INSERT INTO coop.activites (structure_employeuse_main_id) SELECT ${SOURCE} FROM generate_series(1, 2500)
    `
    await compterLesLignesParInstruction()

    // WHEN
    const result = await transferer(['coop'])

    // THEN aucune instruction ne dépasse un lot, et toutes les activités sont repointées.
    expect(result).toBe('OK')
    await expect(lignesParInstruction()).resolves.toStrictEqual([1000, 1000, 502])
    await expect(referencesCoopVers(CIBLE)).resolves.toStrictEqual({ activites: 2502, employesStructures: 1 })
    await expect(referencesCoopVers(SOURCE)).resolves.toStrictEqual({ activites: 0, employesStructures: 0 })
    await expect(dernierAudit()).resolves.toMatchObject({ moved_identifiers: { coop_activites_repointees: 2502 } })
  })

  it('laisse les activités coop sur la source quand la notion coop n’est pas transférée', async () => {
    // GIVEN une source portant un contact, la notion coop et des activités coop.
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await lierContact(SOURCE)
    await affecter(SOURCE, 'coop')
    await creerSchemaCoopPostBascule(SOURCE)

    // WHEN
    const result = await transferer(['contacts'])

    // THEN
    expect(result).toBe('OK')
    await expect(referencesCoopVers(SOURCE)).resolves.toStrictEqual({ activites: 2, employesStructures: 1 })
    await expect(referencesCoopVers(CIBLE)).resolves.toStrictEqual({ activites: 0, employesStructures: 0 })
  })

  it('accorde à la transaction un délai au-delà des 5 s par défaut de Prisma (repointage coop lent en prod)', async () => {
    // GIVEN deux structures ; le repointage des activités coop (triggers des compteurs coop) peut
    // dépasser les 5 s par défaut, comme la fusion en prod (13 s).
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })
    await creerUneStructure({ id: CIBLE, nom: 'Structure transfert notions cible', siret: '99001100000002' })
    await lierContact(SOURCE)
    const transaction = vi.spyOn(prisma, '$transaction')

    // WHEN
    await transferer(['contacts'])

    // THEN
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { timeout: 300_000 })
  })

  it('retourne structureIntrouvable quand une structure n’existe pas', async () => {
    // GIVEN seule la source existe.
    await seedBase()
    await creerUneStructure({ id: SOURCE, nom: 'Structure transfert notions source', siret: '99001100000001' })

    // WHEN
    const result = await new PrismaStructureTransfertRepository().transfererNotions({
      idCible: 999999,
      idSource: SOURCE,
      notions: ['contacts'],
      parUtilisateur: 1,
    })

    // THEN
    expect(result).toBe('structureIntrouvable')
  })
})

async function transferer(notions: ReadonlyArray<NotionCle>): Promise<string> {
  return new PrismaStructureTransfertRepository().transfererNotions({
    idCible: CIBLE,
    idSource: SOURCE,
    notions,
    parUtilisateur: 1,
  })
}

async function seedBase(): Promise<void> {
  await creerUneRegion({ code: REGION, nom: 'Région de test notions' })
  await creerUnDepartement({ code: DEPT, nom: 'Département de test notions', regionCode: REGION })
  await creerUneGouvernance({ departementCode: DEPT })
}

async function lierContact(structureId: number): Promise<void> {
  const contactId = await creerUnContact({ email: 'tn.contact@example.com', nom: 'TransfertNotionsContact' })
  await prisma.contact_structure_administrative.create({
    data: { contact_id: contactId, structure_administrative_id: structureId },
  })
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

async function idsScalaires(id: number): Promise<Record<string, null | number | string>> {
  const structure = await prisma.main_structure_administrative.findUnique({ where: { id } })
  return {
    ac: structure?.structure_ac_id ?? null,
    coop: structure?.structure_coop_id ?? null,
    mandats: structure?.nb_mandats_ac ?? null,
    tp: structure?.structure_tp_id ?? null,
  }
}

async function estSupprimee(id: number): Promise<boolean> {
  const structure = await prisma.main_structure_administrative.findUnique({ where: { id } })
  return structure?.deleted_at != null
}

async function creerUnReseau(id: number, override?: Readonly<{ structurePorteuseId: number }>): Promise<void> {
  await creerUnGroupement({ ...override, id, nom: `Réseau transfert ${id}`, type: 'grand_reseau' })
}

async function rattacher(structureAdministrativeId: number, groupementId: number): Promise<void> {
  await prisma.groupementStructureRecord.create({
    data: { groupementId, origine: 'import', structureAdministrativeId },
  })
}

async function reseauActifDe(structureAdministrativeId: number): Promise<number | undefined> {
  const rattachement = await prisma.groupementStructureRecord.findFirst({
    where: { detacheLe: null, structureAdministrativeId },
  })
  return rattachement?.groupementId
}

async function structureDeRattachementDu(groupementId: number): Promise<null | number | undefined> {
  const groupement = await prisma.groupementRecord.findUnique({ where: { id: groupementId } })
  return groupement?.structurePorteuseId
}

async function nombreDeContactsDe(structureAdministrativeId: number): Promise<number> {
  return prisma.contact_structure_administrative.count({
    where: { structure_administrative_id: structureAdministrativeId },
  })
}

async function nombreAudits(): Promise<number> {
  const lignes = await prisma.$queryRaw<Array<{ total: bigint }>>`
    SELECT COUNT(*) AS total FROM audit.structure_merge_log
    WHERE dag_id = 'min-ui-transfert' AND loser_id = ${SOURCE}
  `
  return Number(lignes.at(0)?.total ?? 0)
}

// Trace le nombre de lignes de chaque UPDATE sur coop.activites, comme le voient les triggers des
// compteurs coop (par instruction, tables de transition).
async function compterLesLignesParInstruction(): Promise<void> {
  await prisma.$executeRaw`CREATE TABLE coop.lignes_par_instruction (id serial PRIMARY KEY, lignes integer)`
  await prisma.$executeRaw`
    CREATE FUNCTION coop.compter_les_lignes() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      INSERT INTO coop.lignes_par_instruction (lignes) SELECT count(*) FROM nouvelles;
      RETURN NULL;
    END $$
  `
  await prisma.$executeRaw`
    CREATE TRIGGER compter_les_lignes AFTER UPDATE ON coop.activites REFERENCING NEW TABLE AS nouvelles
    FOR EACH STATEMENT EXECUTE FUNCTION coop.compter_les_lignes()
  `
}

async function lignesParInstruction(): Promise<ReadonlyArray<number>> {
  const lignes = await prisma.$queryRaw<Array<{ lignes: number }>>`
    SELECT lignes FROM coop.lignes_par_instruction WHERE lignes > 0 ORDER BY id
  `
  return lignes.map(({ lignes }) => lignes)
}

async function dernierAudit(): Promise<Record<string, unknown> | undefined> {
  const lignes = await prisma.$queryRaw<Array<Record<string, unknown>>>`
    SELECT moved_identifiers FROM audit.structure_merge_log
    WHERE dag_id = 'min-ui-transfert' AND loser_id = ${SOURCE}
    ORDER BY id DESC LIMIT 1
  `
  return lignes.at(0)
}

async function nettoyer(): Promise<void> {
  // On supprime le schéma coop matérialisé : les autres fichiers de tests qui l'utilisent le
  // recréent dans leur beforeAll.
  await prisma.$executeRaw`DROP SCHEMA IF EXISTS coop CASCADE`
  await prisma.$executeRaw`
    DELETE FROM audit.structure_merge_log WHERE dag_id = 'min-ui-transfert' AND loser_id IN (${SOURCE}, ${CIBLE})
  `
  await prisma.groupementStructureRecord.deleteMany({ where: { groupementId: { in: [RESEAU, AUTRE_RESEAU] } } })
  await prisma.groupementRecord.deleteMany({ where: { id: { in: [RESEAU, AUTRE_RESEAU] } } })
  await prisma.main_personne_affectations_emploi.deleteMany({
    where: { structure_administrative_id: { in: [SOURCE, CIBLE] } },
  })
  await prisma.membreRecord.deleteMany({ where: { structureId: { in: [SOURCE, CIBLE] } } })
  await prisma.utilisateurRecord.deleteMany({ where: { structureId: { in: [SOURCE, CIBLE] } } })
  await prisma.contact_structure_administrative.deleteMany({
    where: { structure_administrative_id: { in: [SOURCE, CIBLE] } },
  })
  await prisma.main_contact.deleteMany({ where: { nom: 'TransfertNotionsContact' } })
  if (personnesCreees.length > 0) {
    await prisma.personne.deleteMany({ where: { id: { in: personnesCreees } } })
    personnesCreees = []
  }
  await prisma.main_structure_administrative.deleteMany({ where: { id: { in: [SOURCE, CIBLE] } } })
  await prisma.gouvernanceRecord.deleteMany({ where: { departementCode: DEPT } })
  await prisma.departementRecord.deleteMany({ where: { code: DEPT } })
  await prisma.regionRecord.deleteMany({ where: { code: REGION } })
}
