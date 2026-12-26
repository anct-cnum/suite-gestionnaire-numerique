import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaCommunesCoopLoader } from './PrismaCommunesCoopLoader'
import {
  creerUneActiviteCoop,
  creerUnePersonne,
  creerUnePersonneAffectation,
  creerUneStructure,
  creerUnGroupement,
  materialiserLesActivitesCoop,
} from './testHelper'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('communes coop loader : périmètre', () => {
  // Sérialise les fichiers de tests qui matérialisent le schéma coop (verrou tenu par la connexion
  // unique du worker, connection_limit=1).
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await materialiserLesActivitesCoop()
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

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
    await creerUneActiviteCoop({ lieuCodeInsee: '75001', structureEmployeuseId: 244601 })
    await creerUneActiviteCoop({ lieuCodeInsee: '05001', structureEmployeuseId: 244603 })
    await creerUneActiviteCoop({ lieuCodeInsee: '26001', structureEmployeuseId: 244603 })

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', scopeFiltre)

    // THEN
    expect(communes.map((commune) => commune.value)).toStrictEqual(attendus)
  })

  it('un administrateur : les communes de toutes les activités', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneActiviteCoop({ lieuCodeInsee: '05001', structureEmployeuseId: 244602 })

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', { type: 'national' })

    // THEN
    expect(communes.map((commune) => commune.value)).toContain('05001')
  })

  it('un périmètre départemental vide ne retrouve aucune commune', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneActiviteCoop({ lieuCodeInsee: '05001', structureEmployeuseId: 244602 })

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', { codes: [], type: 'departemental' })

    // THEN
    expect(communes).toStrictEqual([])
  })

  it('une structure : les communes des activités faites pour son compte, pas celles faites chez l’ancien employeur de son médiateur', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Paris', departementCode: '75', id: 244601, nom: 'Nouvel employeur' })
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Ancien employeur' })
    const mediateur = await creerUnePersonne({ is_mediateur: true })
    await creerUnePersonneAffectation({ personne_id: mediateur, structure_id: 244601, type: 'structure_emploi' })
    await creerUneActiviteCoop({ lieuCodeInsee: '05001', structureEmployeuseId: 244602 })
    await creerUneActiviteCoop({ lieuCodeInsee: '75001', structureEmployeuseId: 244601 })

    // WHEN
    const communesNouvelEmployeur = await new PrismaCommunesCoopLoader().rechercher('', {
      id: 244601,
      type: 'structure',
    })
    const communesAncienEmployeur = await new PrismaCommunesCoopLoader().rechercher('', {
      id: 244602,
      type: 'structure',
    })

    // THEN
    expect(communesNouvelEmployeur.map((commune) => commune.value)).toStrictEqual(['75001'])
    expect(communesAncienEmployeur.map((commune) => commune.value)).toStrictEqual(['05001'])
  })

  it('ignore les activités supprimées côté Coop', async () => {
    // GIVEN
    await creerUneStructure({ commune: 'Gap', departementCode: '05', id: 244602, nom: 'Structure' })
    await creerUneStructure({ commune: 'Valence', departementCode: '26', id: 244603, nom: 'Autre structure' })
    await creerUneActiviteCoop({ lieuCodeInsee: '05001', structureEmployeuseId: 244602, supprimee: true })
    await creerUneActiviteCoop({ lieuCodeInsee: '26001', structureEmployeuseId: 244602 })

    // WHEN
    const communes = await new PrismaCommunesCoopLoader().rechercher('', { type: 'national' })
    const communesParCodes = await new PrismaCommunesCoopLoader().recupererParCodes(['05001', '26001'])

    // THEN
    expect(communes.map((commune) => commune.value)).toStrictEqual(['26001'])
    expect(communesParCodes.map((commune) => commune.value)).toStrictEqual(['26001'])
  })
})
