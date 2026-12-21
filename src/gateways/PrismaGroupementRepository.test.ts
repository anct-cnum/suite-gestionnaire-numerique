import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { PrismaGroupementRepository } from './PrismaGroupementRepository'
import { contexteJournalisationMin } from './shared/contexteJournalisationMin'
import { creerUneStructure, creerUnGroupement, creerUnUtilisateur } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'

// Le repository ouvre sa propre transaction : pas de transaction de test englobante, des identifiants propres à ce
// fichier et un nettoyage explicite. Le verrou est celui des fichiers qui nettoient les structures, car un groupement
// enregistré ici pointe sur une structure (voir PrismaListeStructuresLoader.test).
const STRUCTURE = 942_464
const STRUCTURE_SUPPRIMEE = 942_465
const GROUPEMENT_EXISTANT = 942_466
const PREFIXE = 'Test 2464'
const SSO_ACTEUR = 'test-2464-sso'

describe('groupement repository', () => {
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
    await creerLesTerritoires()
  })

  afterEach(async () => {
    // Insensible à la casse et aux espaces : un nom saisi « en majuscules, avec des espaces » doit aussi partir
    const groupements = { nom: { contains: PREFIXE, mode: 'insensitive' as const } }
    await prisma.groupementTerritoireRecord.deleteMany({ where: { relationGroupement: groupements } })
    await prisma.groupementRecord.deleteMany({ where: groupements })
    await prisma.main_structure_administrative.deleteMany({ where: { id: { in: [STRUCTURE, STRUCTURE_SUPPRIMEE] } } })
    await prisma.utilisateurRecord.deleteMany({ where: { ssoId: SSO_ACTEUR } })
  })

  afterAll(async () => {
    await prisma.$executeRaw`DELETE FROM admin.departement WHERE code IN ('X11', 'X12', 'X21')`
    await prisma.$executeRaw`DELETE FROM admin.region WHERE code IN ('X1', 'X2')`
    await prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`
  })

  it('crée un grand réseau avec sa structure de rattachement, sans territoire (#2464, T5)', async () => {
    // GIVEN
    await creerUneStructure({ id: STRUCTURE })

    // WHEN
    const cree = await new PrismaGroupementRepository().creerSiNomLibre({
      nom: `${PREFIXE} Croix-Rouge`,
      structureDeRattachementId: STRUCTURE,
      territoire: { departements: [], regions: [] },
      type: 'grand_reseau',
    })

    // THEN
    expect(cree).toBe(true)
    const groupement = await prisma.groupementRecord.findUniqueOrThrow({
      include: { territoires: true },
      where: { nom: `${PREFIXE} Croix-Rouge` },
    })
    expect(groupement).toMatchObject({ structurePorteuseId: STRUCTURE, territoires: [], type: 'grand_reseau' })
  })

  it('crée un hub dont le périmètre couvre les départements de sa région et ses autres départements (#2464, T6, T7)', async () => {
    // WHEN
    const cree = await new PrismaGroupementRepository().creerSiNomLibre({
      nom: `${PREFIXE} Hub du Sud`,
      structureDeRattachementId: null,
      territoire: { departements: ['X21'], regions: ['X1'] },
      type: 'hub',
    })

    // THEN
    expect(cree).toBe(true)
    const { id, structurePorteuseId } = await prisma.groupementRecord.findUniqueOrThrow({
      where: { nom: `${PREFIXE} Hub du Sud` },
    })
    expect(structurePorteuseId).toBeNull()
    const perimetre = await prisma.$queryRaw<ReadonlyArray<Readonly<{ departement_code: string }>>>`
      SELECT departement_code FROM main.groupement_departement WHERE groupement_id = ${id} ORDER BY departement_code`
    expect(perimetre.map(({ departement_code }) => departement_code)).toStrictEqual(['X11', 'X12', 'X21'])
  })

  it.each([
    { intention: 'le même nom', nom: `${PREFIXE} Emmaüs Connect` },
    {
      intention: 'sans accent, en majuscules, avec des espaces autour',
      nom: `  ${PREFIXE.toUpperCase()} EMMAUS CONNECT `,
    },
  ])('refuse un nom déjà pris ($intention), sans rien écrire (#2464, T8)', async ({ nom }) => {
    // GIVEN
    await creerUnGroupement({ id: GROUPEMENT_EXISTANT, nom: `${PREFIXE} Emmaüs Connect`, type: 'grand_reseau' })

    // WHEN
    const cree = await new PrismaGroupementRepository().creerSiNomLibre({
      nom,
      structureDeRattachementId: null,
      territoire: { departements: ['X11'], regions: [] },
      type: 'hub',
    })

    // THEN
    expect(cree).toBe(false)
    await expect(prisma.groupementRecord.count({ where: { nom: { startsWith: PREFIXE } } })).resolves.toBe(1)
    await expect(prisma.groupementTerritoireRecord.count({ where: { departementCode: 'X11' } })).resolves.toBe(0)
  })

  it('n’écrit rien quand le territoire ne peut pas être enregistré : groupement et territoire vont ensemble', async () => {
    // GIVEN
    const repository = new PrismaGroupementRepository()

    // WHEN
    const creation = repository.creerSiNomLibre({
      nom: `${PREFIXE} Hub inconnu`,
      structureDeRattachementId: null,
      territoire: { departements: ['X11', 'X99'], regions: [] },
      type: 'hub',
    })

    // THEN
    await expect(creation).rejects.toThrow('groupement_territoire_departement_code_fkey')
    await expect(prisma.groupementRecord.count({ where: { nom: `${PREFIXE} Hub inconnu` } })).resolves.toBe(0)
  })

  // Traçabilité (#2464 RG14) : la création du groupement et de chaque ligne de son territoire.
  it('journalise la création du groupement et de son territoire', async () => {
    // GIVEN un acteur connu : sans acteur résolu, la journalisation n'écrit rien
    await creerUnUtilisateur({ ssoEmail: 'acteur.2464@example.com', ssoId: SSO_ACTEUR })

    // WHEN
    const runId = await journalise(async () =>
      new PrismaGroupementRepository().creerSiNomLibre({
        nom: `${PREFIXE} Hub journalisé`,
        structureDeRattachementId: null,
        territoire: { departements: ['X21'], regions: ['X1'] },
        type: 'hub',
      })
    )

    // THEN
    const { id } = await prisma.groupementRecord.findUniqueOrThrow({ where: { nom: `${PREFIXE} Hub journalisé` } })
    const evenements = await prisma.$queryRaw<ReadonlyArray<Readonly<{ action: string; source_key: string }>>>`
      SELECT donnee->>'action' AS action, source_key, donnee->'value'->>'groupement_id' AS groupement_id
      FROM source.min__evenements WHERE run_id = ${runId} ORDER BY id`
    expect(evenements).toStrictEqual([
      { action: 'create', groupement_id: null, source_key: 'main.groupement' },
      { action: 'create', groupement_id: String(id), source_key: 'main.groupement_territoire' },
      { action: 'create', groupement_id: String(id), source_key: 'main.groupement_territoire' },
    ])
  })

  it('une structure existe si elle n’est pas supprimée', async () => {
    // GIVEN
    await creerUneStructure({ id: STRUCTURE })
    await creerUneStructure({ deleted_at: epochTime, id: STRUCTURE_SUPPRIMEE })
    const repository = new PrismaGroupementRepository()

    // WHEN / THEN
    await expect(repository.structureExiste(STRUCTURE)).resolves.toBe(true)
    await expect(repository.structureExiste(STRUCTURE_SUPPRIMEE)).resolves.toBe(false)
    await expect(repository.structureExiste(999_999_999)).resolves.toBe(false)
  })
})

async function creerLesTerritoires(): Promise<void> {
  await prisma.$executeRaw`INSERT INTO admin.region (geom, code, nom)
    VALUES (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), 'X1', 'Région de test 2464 A'),
           (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), 'X2', 'Région de test 2464 B')
    ON CONFLICT DO NOTHING`
  await prisma.$executeRaw`INSERT INTO admin.departement (geom, region_id, code, nom)
    SELECT public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), r.id, d.code, d.nom
    FROM (VALUES ('X11', 'X1', 'Département X11'), ('X12', 'X1', 'Département X12'), ('X21', 'X2', 'Département X21'))
      AS d(code, region, nom)
    JOIN admin.region r ON r.code = d.region
    ON CONFLICT DO NOTHING`
}

async function journalise(ecrire: () => Promise<unknown>): Promise<string> {
  const runId = `test-2464-${randomUUID()}`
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
