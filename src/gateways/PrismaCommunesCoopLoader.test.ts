import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaCommunesCoopLoader } from './PrismaCommunesCoopLoader'
import {
  creerUnePersonne,
  creerUnePersonneAffectation,
  creerUneStructure,
  creerUnGroupement,
  materialiserActivitesCoop,
} from './testHelper'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('communes coop loader : périmètre', () => {
  beforeEach(async () => {
    await prisma.$queryRaw`START TRANSACTION`
    await materialiserActivitesCoop()
  })

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it.each<Readonly<{ attendus: ReadonlyArray<string>; intention: string; scopeFiltre: ScopeFiltre }>>([
    {
      attendus: ['05001', '75001'],
      intention:
        'une structure co-porteuse : les communes des activités de sa structure et des départements co-portés, pas celles d’un département où elle est simple membre',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      attendus: ['26001'],
      intention: 'un gestionnaire départemental : les communes de son département',
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    },
    {
      attendus: ['75001'],
      intention: 'un gestionnaire de structure : les communes des activités de sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      attendus: ['05001', '26001'],
      intention: 'un grand réseau : les communes des activités de ses structures',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
  ])('$intention', async ({ attendus, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ commune: 'Paris', departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ commune: 'Valence', departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnGroupement({ id: 244621, nom: 'Réseau', type: 'grand_reseau' })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 244621, origine: 'import', structureAdministrativeId: 244603 },
    })
    await creerUneActivite(await creerUnMediateur(244601), '75001')
    await creerUneActivite(await creerUnMediateur(244603), '05001')
    await creerUneActivite(await creerUnMediateur(244603), '26001')

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', scopeFiltre)

    // THEN
    expect(communes.map((commune) => commune.value)).toStrictEqual(attendus)
  })

  it('un administrateur : les communes de toutes les activités', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneActivite(await creerUnMediateur(244602), '05001')

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', { type: 'national' })

    // THEN
    expect(communes.map((commune) => commune.value)).toContain('05001')
  })

  it('un périmètre départemental vide ne retrouve aucune commune', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneActivite(await creerUnMediateur(244602), '05001')

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', { codes: [], type: 'departemental' })

    // THEN
    expect(communes).toStrictEqual([])
  })
})

async function creerUnMediateur(structureId: number): Promise<number> {
  const personneId = await creerUnePersonne({ is_mediateur: true })
  await creerUnePersonneAffectation({ personne_id: personneId, structure_id: structureId, type: 'structure_emploi' })
  return personneId
}

async function creerUneActivite(personneId: number, codeInsee: string): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO main.activites_coop (personne_id, type, date, duree, type_lieu, lieu_code_insee)
    VALUES (${personneId}, 'individuel', '2026-01-15', 60, 'LieuActivite', ${codeInsee})
  `
}
