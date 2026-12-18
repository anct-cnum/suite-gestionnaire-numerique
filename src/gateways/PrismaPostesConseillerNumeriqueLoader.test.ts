import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaPostesConseillerNumeriqueLoader } from './PrismaPostesConseillerNumeriqueLoader'
import * as historiqueSource from './shared/historiqueSource'
import { creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Filtre géographique recoupé avec le scope (#2372 RG8) : la requête est valide pour chaque combinaison
// (le loader renvoie un ErrorReadModel en cas d'échec SQL).
describe('postes conseiller numérique loader : filtre géographique recoupé avec le scope', () => {
  it.each<Readonly<{ codeDepartement?: string; codeEpci?: string; scopeFiltre: ScopeFiltre }>>([
    { codeDepartement: '75', scopeFiltre: { id: 21, type: 'reseau' } },
    { codeEpci: '246900575', scopeFiltre: { id: 21, type: 'reseau' } },
    { codeDepartement: '69', scopeFiltre: { codes: ['69'], type: 'departemental' } },
  ])('en scope $scopeFiltre.type', async ({ codeDepartement, codeEpci, scopeFiltre }) => {
    // GIVEN
    // La date du dernier import vient d'une table de l'entrepôt absente de la base de test.
    vi.spyOn(historiqueSource, 'recupererDateDernierImportIdPoste').mockResolvedValueOnce(null)

    // WHEN
    const readModel = await new PrismaPostesConseillerNumeriqueLoader().get({
      codeDepartement,
      codeEpci,
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect(readModel).not.toHaveProperty('type', 'error')
  })
})

describe('postes conseiller numérique loader : périmètre selon le rôle', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('voit les postes de sa structure et ceux des départements co-portés, pas ceux d’un département où elle est simple membre', async () => {
    // GIVEN
    vi.spyOn(historiqueSource, 'recupererDateDernierImportIdPoste').mockResolvedValueOnce(null)
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnPoste(244601)
    await creerUnPoste(244602)
    await creerUnPoste(244603)

    // WHEN
    const readModel = await new PrismaPostesConseillerNumeriqueLoader().get({
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    })

    // THEN
    expect('type' in readModel ? [] : readModel.postes.map((poste) => poste.nomStructure)).toStrictEqual([
      'Ma structure',
      'Structure co-portée',
    ])
  })

  it.each<Readonly<{ attendus: ReadonlyArray<string>; intention: string; scopeFiltre: ScopeFiltre }>>([
    {
      attendus: ['Structure co-portée'],
      intention: 'départemental : les postes de son département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      attendus: ['Ma structure'],
      intention: 'structure : les postes de sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      attendus: ['Structure membre'],
      intention: 'réseau : les postes des structures rattachées',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
  ])('$intention', async ({ attendus, scopeFiltre }) => {
    // GIVEN
    vi.spyOn(historiqueSource, 'recupererDateDernierImportIdPoste').mockResolvedValueOnce(null)
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnGroupement({ id: 244621, nom: 'Réseau', type: 'grand_reseau' })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 244621, origine: 'import', structureAdministrativeId: 244603 },
    })
    await creerUnPoste(244601)
    await creerUnPoste(244602)
    await creerUnPoste(244603)

    // WHEN
    const readModel = await new PrismaPostesConseillerNumeriqueLoader().get({
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect('type' in readModel ? [] : readModel.postes.map((poste) => poste.nomStructure)).toStrictEqual(attendus)
  })

  it('un périmètre départemental vide ne ramène aucun poste', async () => {
    // GIVEN
    vi.spyOn(historiqueSource, 'recupererDateDernierImportIdPoste').mockResolvedValueOnce(null)
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUnPoste(244602)

    // WHEN
    const readModel = await new PrismaPostesConseillerNumeriqueLoader().get({
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codes: [], type: 'departemental' },
    })

    // THEN
    expect('type' in readModel ? ['erreur'] : readModel.postes).toStrictEqual([])
  })
})

async function creerUnPoste(structureId: number): Promise<void> {
  await prisma.poste.create({
    data: { date_attribution: epochTime, etat: 'occupe', poste_conum_id: structureId, structure_id: structureId },
  })
}
