import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaRattachementReseauRepository } from './PrismaRattachementReseauRepository'
import { creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime, epochTimeMinusOneDay } from '@/shared/testHelper'

describe('rattachements aux réseaux repository', () => {
  beforeAll(async () => {
    // Même verrou que les autres fichiers qui nettoient les structures (voir PrismaListeStructuresLoader.test).
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await prisma.main_structure_administrative.deleteMany()
    await prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('rattacher une structure sans réseau crée un rattachement manuel', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUneStructure({ id: 7 })

    // WHEN
    await new PrismaRattachementReseauRepository().rattacher(7, 21)

    // THEN
    const record = await prisma.groupementStructureRecord.findUniqueOrThrow({
      where: { structureAdministrativeId: 7 },
    })
    expect(record).toMatchObject({ detacheLe: null, groupementId: 21, origine: 'manuel' })
  })

  it('rattacher une structure détachée efface la date de détachement et la marque manuelle', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUnGroupement({ id: 22, nom: 'UNAF', type: 'grand_reseau' })
    await creerUneStructure({ id: 7 })
    await prisma.groupementStructureRecord.create({
      data: { detacheLe: epochTime, groupementId: 22, origine: 'import', structureAdministrativeId: 7 },
    })

    // WHEN
    await new PrismaRattachementReseauRepository().rattacher(7, 21)

    // THEN
    const record = await prisma.groupementStructureRecord.findUniqueOrThrow({
      where: { structureAdministrativeId: 7 },
    })
    expect(record).toMatchObject({ detacheLe: null, groupementId: 21, origine: 'manuel' })
  })

  it('détacher date le rattachement actif et conserve la ligne', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUneStructure({ id: 7 })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 21, origine: 'import', structureAdministrativeId: 7 },
    })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN
    const premierDetachement = await repository.detacher(7, 21, epochTime)
    const secondDetachement = await repository.detacher(7, 21, epochTimeMinusOneDay)

    // THEN
    expect(premierDetachement).toBe(1)
    expect(secondDetachement).toBe(0)
    const record = await prisma.groupementStructureRecord.findUniqueOrThrow({
      where: { structureAdministrativeId: 7 },
    })
    expect(record).toMatchObject({ detacheLe: epochTime, groupementId: 21, origine: 'import' })
  })

  it('détacher une structure d’un autre réseau ne change rien', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUnGroupement({ id: 22, nom: 'UNAF', type: 'grand_reseau' })
    await creerUneStructure({ id: 7 })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 22, origine: 'import', structureAdministrativeId: 7 },
    })

    // WHEN
    const nombre = await new PrismaRattachementReseauRepository().detacher(7, 21, epochTime)

    // THEN
    expect(nombre).toBe(0)
  })

  it('lit le rattachement, l’existence de la structure et le type du groupement', async () => {
    // GIVEN
    await creerUnGroupement({ id: 1, nom: 'Hinaura', type: 'hub' })
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUneStructure({ id: 7 })
    await creerUneStructure({ deleted_at: epochTime, id: 8 })
    await prisma.groupementStructureRecord.create({
      data: { detacheLe: epochTime, groupementId: 21, origine: 'import', structureAdministrativeId: 7 },
    })
    const repository = new PrismaRattachementReseauRepository()

    // WHEN / THEN
    await expect(repository.rattachementDe(7)).resolves.toStrictEqual({ estDetache: true, groupementId: 21 })
    await expect(repository.rattachementDe(8)).resolves.toBeUndefined()
    await expect(repository.structureExiste(7)).resolves.toBe(true)
    await expect(repository.structureExiste(8)).resolves.toBe(false)
    await expect(repository.structureExiste(9)).resolves.toBe(false)
    await expect(repository.typeDuGroupement(1)).resolves.toBe('hub')
    await expect(repository.typeDuGroupement(21)).resolves.toBe('grand_reseau')
    await expect(repository.typeDuGroupement(99)).resolves.toBeUndefined()
  })
})
