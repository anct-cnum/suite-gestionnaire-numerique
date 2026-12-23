import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaGroupementsLoader } from './PrismaGroupementsLoader'
import { creerUneStructure, creerUnGroupement, creerUnUtilisateur } from './testHelper'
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

  it('liste les groupements : structure de rattachement, territoire, nombre de structures et de gestionnaires', async () => {
    // GIVEN
    await creerTerritoires()
    await creerUnGroupement({ id: 1, nom: 'Hinaura', type: 'hub' })
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerRattachements()
    await prisma.groupementRecord.update({ data: { structurePorteuseId: 1 }, where: { id: 21 } })
    await prisma.groupementTerritoireRecord.createMany({
      data: [
        { departementCode: '75', groupementId: 1 },
        { groupementId: 1, regionCode: '84' },
        { departementCode: '13', groupementId: 1 },
        { groupementId: 1, regionCode: '11' },
      ],
    })
    await creerUnUtilisateur({
      groupementId: 21,
      role: 'gestionnaire_groupement',
      ssoEmail: 'a@example.net',
      ssoId: 'a',
    })
    await creerUnUtilisateur({
      groupementId: 21,
      isSupprime: true,
      role: 'gestionnaire_groupement',
      ssoEmail: 'b@example.net',
      ssoId: 'b',
    })
    await creerUnUtilisateur({
      groupementId: 21,
      role: 'gestionnaire_structure',
      ssoEmail: 'c@example.net',
      ssoId: 'c',
    })
    await creerUnUtilisateur({
      groupementId: 1,
      role: 'gestionnaire_groupement',
      ssoEmail: 'd@example.net',
      ssoId: 'd',
    })

    // WHEN
    const groupements = await new PrismaGroupementsLoader().groupements({ limite: 10, page: 0, recherche: '' })

    // THEN
    expect(groupements).toStrictEqual({
      groupements: [
        {
          id: 1,
          nom: 'Hinaura',
          nombreDeGestionnaires: 1,
          nombreDeStructures: 2,
          structureDeRattachement: null,
          territoire: {
            departements: [
              { code: '13', nom: 'Bouches-du-Rhône' },
              { code: '75', nom: 'Paris' },
            ],
            regions: ['Auvergne-Rhône-Alpes', 'Île-de-France'],
          },
          type: 'hub',
        },
        {
          id: 21,
          nom: 'La Poste',
          nombreDeGestionnaires: 1,
          nombreDeStructures: 1,
          structureDeRattachement: { nom: 'Bureau de Lyon', siret: '00000000000001' },
          territoire: { departements: [], regions: [] },
          type: 'grand_reseau',
        },
      ],
      nombreDeGrandsReseaux: 1,
      nombreDeHubs: 1,
      total: 2,
    })
  })

  it.each([
    { intention: 'sans tenir compte des accents ni des majuscules', recherche: 'EMMAUS', trouve: 'Emmaüs Connect' },
    { intention: 'quelle que soit l’apostrophe', recherche: "chambres d'agri", trouve: 'Chambres d’agriculture' },
  ])('recherche un groupement par son nom $intention', async ({ recherche, trouve }) => {
    // GIVEN
    await creerUnGroupement({ id: 1, nom: 'Hinaura', type: 'hub' })
    await creerUnGroupement({ id: 20, nom: 'Emmaüs Connect', type: 'grand_reseau' })
    await creerUnGroupement({ id: 31, nom: 'Chambres d’agriculture', type: 'grand_reseau' })

    // WHEN
    const groupements = await new PrismaGroupementsLoader().groupements({ limite: 10, page: 0, recherche })

    // THEN
    expect(groupements.groupements.map((groupement) => groupement.nom)).toStrictEqual([trouve])
    expect(groupements.total).toBe(1)
    expect(groupements.nombreDeGrandsReseaux).toBe(2)
    expect(groupements.nombreDeHubs).toBe(1)
  })

  it('pagine les groupements triés par nom, sans tenir compte des accents', async () => {
    // GIVEN
    await creerUnGroupement({ id: 1, nom: 'La Poste', type: 'grand_reseau' })
    await creerUnGroupement({ id: 2, nom: 'Émeraude', type: 'hub' })
    await creerUnGroupement({ id: 3, nom: 'Croix-Rouge', type: 'grand_reseau' })

    // WHEN
    const premierePage = await new PrismaGroupementsLoader().groupements({ limite: 2, page: 0, recherche: '' })
    const secondePage = await new PrismaGroupementsLoader().groupements({ limite: 2, page: 1, recherche: '' })

    // THEN
    expect(premierePage.groupements.map((groupement) => groupement.nom)).toStrictEqual(['Croix-Rouge', 'Émeraude'])
    expect(secondePage.groupements.map((groupement) => groupement.nom)).toStrictEqual(['La Poste'])
    expect(secondePage.total).toBe(3)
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
      type: 'grand_reseau',
    })
  })

  it('la fiche d’un groupement inconnu est vide', async () => {
    // WHEN
    const groupement = await new PrismaGroupementsLoader().groupement(99)

    // THEN
    expect(groupement).toBeUndefined()
  })

  it('liste tous les groupements, hubs et grands réseaux, triés par nom', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUnGroupement({ id: 1, nom: 'Hinaura', type: 'hub' })
    await creerUnGroupement({ id: 32, nom: 'APF France handicap - HDF', type: 'grand_reseau' })

    // WHEN
    const groupements = await new PrismaGroupementsLoader().listeDesGroupements()

    // THEN
    expect(groupements).toStrictEqual([
      { id: 32, nom: 'APF France handicap - HDF' },
      { id: 1, nom: 'Hinaura' },
      { id: 21, nom: 'La Poste' },
    ])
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
    ), (
      public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326),
      (SELECT id FROM admin.region WHERE code = '84'),
      '13',
      'Bouches-du-Rhône'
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
