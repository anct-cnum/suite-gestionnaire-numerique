import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaGroupementsLoader } from './PrismaGroupementsLoader'
import { creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'

describe('groupements loader', () => {
  beforeAll(async () => {
    // Même verrou que les autres fichiers qui nettoient les structures (voir PrismaListeStructuresLoader.test).
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await prisma.main_structure_administrative.deleteMany()
    await prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('liste les groupements par nom, avec le nombre de structures rattachées et le territoire', async () => {
    // GIVEN
    await creerTerritoires()
    await creerUnGroupement({ id: 1, nom: 'Hinaura', type: 'hub' })
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await prisma.groupementTerritoireRecord.createMany({
      data: [
        { departementCode: '75', groupementId: 1 },
        { groupementId: 1, regionCode: '84' },
      ],
    })
    await creerRattachements()

    // WHEN
    const groupements = await new PrismaGroupementsLoader().groupements()

    // THEN
    expect(groupements).toStrictEqual([
      {
        id: 1,
        nom: 'Hinaura',
        nombreDeStructures: 0,
        territoire: ['Auvergne-Rhône-Alpes', 'Paris (75)'],
        type: 'hub',
      },
      { id: 21, nom: 'La Poste', nombreDeStructures: 1, territoire: [], type: 'grand_reseau' },
    ])
  })

  it('la fiche d’un réseau liste ses structures, détachées comprises, sans les structures supprimées', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerRattachements()

    // WHEN
    const groupement = await new PrismaGroupementsLoader().groupement(21)

    // THEN
    expect(groupement).toStrictEqual({
      id: 21,
      nom: 'La Poste',
      nombreDeStructures: 1,
      structures: [
        {
          commune: 'PARIS',
          departement: '75',
          detacheLe: null,
          id: 1,
          nom: 'Bureau de Lyon',
          origine: 'import',
          siret: '00000000000001',
        },
        {
          commune: 'PARIS',
          departement: '75',
          detacheLe: epochTime,
          id: 2,
          nom: 'Bureau de Paris',
          origine: 'manuel',
          siret: '00000000000002',
        },
      ],
      territoire: [],
      type: 'grand_reseau',
    })
  })

  it('la fiche d’un groupement inconnu est vide', async () => {
    // WHEN
    const groupement = await new PrismaGroupementsLoader().groupement(99)

    // THEN
    expect(groupement).toBeUndefined()
  })
})

async function creerTerritoires(): Promise<void> {
  await prisma.$executeRaw`INSERT INTO admin.region (geom, code, nom)
    VALUES (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), '84', 'Auvergne-Rhône-Alpes'),
           (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), '11', 'Île-de-France')`
  await prisma.$executeRaw`INSERT INTO admin.departement (geom, region_id, code, nom)
    VALUES (
      public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326),
      (SELECT id FROM admin.region WHERE code = '11'),
      '75',
      'Paris'
    )`
}

async function creerRattachements(): Promise<void> {
  await creerUneStructure({ departementCode: '75', id: 1, nom: 'Bureau de Lyon' })
  await creerUneStructure({ departementCode: '75', id: 2, nom: 'Bureau de Paris' })
  await creerUneStructure({ deleted_at: epochTime, departementCode: '75', id: 3, nom: 'Bureau fermé' })
  await prisma.groupementStructureRecord.createMany({
    data: [
      { groupementId: 21, origine: 'import', structureAdministrativeId: 1 },
      { detacheLe: epochTime, groupementId: 21, origine: 'manuel', structureAdministrativeId: 2 },
      { groupementId: 21, origine: 'import', structureAdministrativeId: 3 },
    ],
  })
}
