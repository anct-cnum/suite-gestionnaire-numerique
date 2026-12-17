import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaStructuresEmployeusesCoopLoader } from './PrismaStructuresEmployeusesCoopLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('structures employeuses coop loader : périmètre', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it.each<Readonly<{ attendus: ReadonlyArray<string>; intention: string; scopeFiltre: ScopeFiltre }>>([
    {
      attendus: ['244601', '244602'],
      intention:
        'une structure co-porteuse : sa structure et celles des départements co-portés, pas celles d’un département où elle est simple membre',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      attendus: ['244603'],
      intention: 'un gestionnaire départemental : les structures de son département',
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    },
    {
      attendus: ['244601'],
      intention: 'un gestionnaire de structure : sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      attendus: ['244603'],
      intention: 'un grand réseau : ses structures',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
  ])('$intention', async ({ attendus, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnGroupement({ id: 244621, nom: 'Réseau', type: 'grand_reseau' })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 244621, origine: 'import', structureAdministrativeId: 244603 },
    })
    await creerUnMediateurCoop(244601, '91111111-1111-4111-8111-111111111111')
    await creerUnMediateurCoop(244602, '92222222-2222-4222-8222-222222222222')
    await creerUnMediateurCoop(244603, '93333333-3333-4333-8333-333333333333')

    // WHEN
    const structures = await new PrismaStructuresEmployeusesCoopLoader().rechercher('', scopeFiltre)

    // THEN
    expect(structures.map((structure) => structure.value)).toStrictEqual(attendus)
  })

  it('un administrateur : toutes les structures', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUnMediateurCoop(244601, '91111111-1111-4111-8111-111111111111')

    // WHEN
    const structures = await new PrismaStructuresEmployeusesCoopLoader().rechercher('Ma structure', {
      type: 'national',
    })

    // THEN
    expect(structures).toStrictEqual([{ label: 'Ma structure', value: '244601' }])
  })
})

async function creerUnMediateurCoop(structureId: number, coopId: string): Promise<void> {
  const personneId = await creerUnePersonne({ coop_id: coopId, is_mediateur: true })
  await creerUnePersonneAffectation({ personne_id: personneId, structure_id: structureId, type: 'structure_emploi' })
}
