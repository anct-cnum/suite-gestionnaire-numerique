import { randomUUID } from 'node:crypto'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

import { PrismaRattachementReseauRepository } from './PrismaRattachementReseauRepository'
import { contexteJournalisationMin } from './shared/contexteJournalisationMin'
import { creerUneStructure, creerUnGroupement, creerUnUtilisateur } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime, epochTimeMinusOneDay } from '@/shared/testHelper'

// Le repository ouvre ses propres transactions (verrou de ligne) : pas de transaction de test englobante,
// des identifiants propres à ce fichier et un nettoyage explicite.
const HUB = 942_401
const LA_POSTE = 942_421
const UNAF = 942_422
const STRUCTURE = 942_407
const STRUCTURE_SUPPRIMEE = 942_408
const SSO_ACTEUR = 'test-2442-sso'

describe('rattachements aux réseaux repository', () => {
  beforeAll(async () => {
    // Le schéma source est hors Prisma (migration externe) : provisionné pour la base de
    // test, comme dans journalisationMin.test (l'ordre des fichiers est aléatoire).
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
    const structures = [STRUCTURE, STRUCTURE_SUPPRIMEE]
    await prisma.groupementStructureRecord.deleteMany({ where: { structureAdministrativeId: { in: structures } } })
    await prisma.main_structure_administrative.deleteMany({ where: { id: { in: structures } } })
    await prisma.groupementRecord.deleteMany({ where: { id: { in: [HUB, LA_POSTE, UNAF] } } })
    await prisma.utilisateurRecord.deleteMany({ where: { ssoId: SSO_ACTEUR } })
  })

  it('rattacher une structure sans réseau crée un rattachement manuel', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })

    // WHEN
    const rattachee = await new PrismaRattachementReseauRepository().rattacherSiLibre(STRUCTURE, LA_POSTE)

    // THEN
    expect(rattachee).toBe(true)
    await expect(rattachement()).resolves.toMatchObject({ detacheLe: null, groupementId: LA_POSTE, origine: 'manuel' })
  })

  it('rattacher une structure détachée réutilise sa ligne, efface la date de détachement et la marque manuelle', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await prisma.groupementStructureRecord.create({
      data: { detacheLe: epochTime, groupementId: UNAF, origine: 'import', structureAdministrativeId: STRUCTURE },
    })

    // WHEN
    const rattachee = await new PrismaRattachementReseauRepository().rattacherSiLibre(STRUCTURE, LA_POSTE)

    // THEN
    expect(rattachee).toBe(true)
    await expect(rattachement()).resolves.toMatchObject({ detacheLe: null, groupementId: LA_POSTE, origine: 'manuel' })
  })

  it.each([
    { groupementActif: UNAF, intention: 'à un autre réseau' },
    { groupementActif: LA_POSTE, intention: 'à ce réseau' },
  ])('rattacher une structure déjà rattachée $intention ne change rien', async ({ groupementActif }) => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: groupementActif, origine: 'import', structureAdministrativeId: STRUCTURE },
    })

    // WHEN
    const rattachee = await new PrismaRattachementReseauRepository().rattacherSiLibre(STRUCTURE, LA_POSTE)

    // THEN
    expect(rattachee).toBe(false)
    await expect(rattachement()).resolves.toMatchObject({
      detacheLe: null,
      groupementId: groupementActif,
      origine: 'import',
    })
  })

  it('deux réseaux qui rattachent la même structure en même temps : un seul l’obtient (#2442, RG12)', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN
    const resultats = await Promise.all([
      repository.rattacherSiLibre(STRUCTURE, LA_POSTE),
      repository.rattacherSiLibre(STRUCTURE, UNAF),
    ])

    // THEN
    expect(resultats.filter(Boolean)).toHaveLength(1)
    const gagnant = resultats[0] ? LA_POSTE : UNAF
    await expect(rattachement()).resolves.toMatchObject({ detacheLe: null, groupementId: gagnant })
  })

  it('détacher date le rattachement actif et conserve la ligne', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: LA_POSTE, origine: 'import', structureAdministrativeId: STRUCTURE },
    })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN
    const premierDetachement = await repository.detacher(STRUCTURE, LA_POSTE, epochTime)
    const secondDetachement = await repository.detacher(STRUCTURE, LA_POSTE, epochTimeMinusOneDay)

    // THEN
    expect(premierDetachement).toBe(1)
    expect(secondDetachement).toBe(0)
    await expect(rattachement()).resolves.toMatchObject({
      detacheLe: epochTime,
      groupementId: LA_POSTE,
      origine: 'import',
    })
  })

  it('détacher une structure d’un autre réseau ne change rien', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: UNAF, origine: 'import', structureAdministrativeId: STRUCTURE },
    })

    // WHEN
    const nombre = await new PrismaRattachementReseauRepository().detacher(STRUCTURE, LA_POSTE, epochTime)

    // THEN
    expect(nombre).toBe(0)
    await expect(rattachement()).resolves.toMatchObject({ detacheLe: null, groupementId: UNAF })
  })

  // Traçabilité (#2442 RG13, #2444 RG11) : date et auteur de chaque rattachement et détachement, et rien pour
  // une écriture refusée.
  it('journalise le rattachement, le détachement et la reprise, mais pas un rattachement refusé', async () => {
    // GIVEN un acteur connu : sans acteur résolu, la journalisation n'écrit rien
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await creerUnUtilisateur({ ssoEmail: 'acteur.2442@example.com', ssoId: SSO_ACTEUR })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN
    const ajout = await journalise(async () => repository.rattacherSiLibre(STRUCTURE, LA_POSTE))
    const refus = await journalise(async () => repository.rattacherSiLibre(STRUCTURE, UNAF))
    const retrait = await journalise(async () => repository.detacher(STRUCTURE, LA_POSTE, epochTime))
    const reprise = await journalise(async () => repository.rattacherSiLibre(STRUCTURE, UNAF))

    // THEN
    await expect(evenements(ajout)).resolves.toStrictEqual([
      { action: 'create', entity_id: String(STRUCTURE), source_key: 'main.groupement_structure' },
    ])
    await expect(evenements(refus)).resolves.toStrictEqual([])
    await expect(evenements(retrait)).resolves.toStrictEqual([
      { action: 'update', entity_id: String(STRUCTURE), source_key: 'main.groupement_structure' },
    ])
    await expect(evenements(reprise)).resolves.toStrictEqual([
      { action: 'update', entity_id: String(STRUCTURE), source_key: 'main.groupement_structure' },
    ])
  })

  it('lit le réseau actif, l’existence de la structure et le type du groupement', async () => {
    // GIVEN
    await creerLesGroupements()
    await creerUneStructure({ id: STRUCTURE })
    await creerUneStructure({ deleted_at: epochTime, id: STRUCTURE_SUPPRIMEE })
    await prisma.groupementStructureRecord.createMany({
      data: [
        { groupementId: LA_POSTE, origine: 'import', structureAdministrativeId: STRUCTURE },
        {
          detacheLe: epochTime,
          groupementId: LA_POSTE,
          origine: 'import',
          structureAdministrativeId: STRUCTURE_SUPPRIMEE,
        },
      ],
    })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN / THEN
    await expect(repository.reseauActifDe(STRUCTURE)).resolves.toBe(LA_POSTE)
    await expect(repository.reseauActifDe(STRUCTURE_SUPPRIMEE)).resolves.toBeUndefined()
    await expect(repository.reseauActifDe(999_999_999)).resolves.toBeUndefined()
    await expect(repository.structureExiste(STRUCTURE)).resolves.toBe(true)
    await expect(repository.structureExiste(STRUCTURE_SUPPRIMEE)).resolves.toBe(false)
    await expect(repository.structureExiste(999_999_999)).resolves.toBe(false)
    await expect(repository.typeDuGroupement(HUB)).resolves.toBe('hub')
    await expect(repository.typeDuGroupement(LA_POSTE)).resolves.toBe('grand_reseau')
    await expect(repository.typeDuGroupement(999_999_999)).resolves.toBeUndefined()
  })
})

async function creerLesGroupements(): Promise<void> {
  await creerUnGroupement({ id: HUB, nom: 'Hub de test 2442', type: 'hub' })
  await creerUnGroupement({ id: LA_POSTE, nom: 'La Poste de test 2442', type: 'grand_reseau' })
  await creerUnGroupement({ id: UNAF, nom: 'UNAF de test 2442', type: 'grand_reseau' })
}

async function journalise(ecrire: () => Promise<unknown>): Promise<string> {
  const runId = `test-2442-${randomUUID()}`
  await contexteJournalisationMin.run(
    {
      actorId: undefined,
      bufferTransaction: null,
      clientTransaction: null,
      ouverteAuxGroupements: true,
      async resoudreSub() {
        return Promise.resolve(SSO_ACTEUR)
      },
      runId,
    },
    ecrire
  )
  return runId
}

async function evenements(
  runId: string
): Promise<ReadonlyArray<Readonly<{ action: string; entity_id: string; source_key: string }>>> {
  return prisma.$queryRaw`
    SELECT donnee->>'action' AS action, donnee->>'entity_id' AS entity_id, source_key
    FROM source.min__evenements WHERE run_id = ${runId} ORDER BY id`
}

async function rattachement(): Promise<unknown> {
  return prisma.groupementStructureRecord.findUniqueOrThrow({ where: { structureAdministrativeId: STRUCTURE } })
}
