import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaStructuresEmployeusesCoopLoader } from './PrismaStructuresEmployeusesCoopLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure } from './testHelper'
import prisma from '../../prisma/prismaClient'

describe('structures employeuses coop loader : périmètre', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('une structure co-porteuse retrouve sa structure et celles des départements co-portés, pas celles d’un département où elle est simple membre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnMediateurCoop(244601, '91111111-1111-4111-8111-111111111111')
    await creerUnMediateurCoop(244602, '92222222-2222-4222-8222-222222222222')
    await creerUnMediateurCoop(244603, '93333333-3333-4333-8333-333333333333')

    // WHEN
    const structures = await new PrismaStructuresEmployeusesCoopLoader().rechercher('', {
      codesCoportes: ['05'],
      id: 244601,
      type: 'structure_et_departements',
    })

    // THEN
    expect(structures).toStrictEqual([
      { label: 'Ma structure', value: '244601' },
      { label: 'Structure co-portée', value: '244602' },
    ])
  })
})

async function creerUnMediateurCoop(structureId: number, coopId: string): Promise<void> {
  const personneId = await creerUnePersonne({ coop_id: coopId, is_mediateur: true })
  await creerUnePersonneAffectation({ personne_id: personneId, structure_id: structureId, type: 'structure_emploi' })
}
