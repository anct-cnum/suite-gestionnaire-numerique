import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaListeAidantsMediateursLoader } from './PrismaListeAidantsMediateursLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { FiltreGeographique } from '@/use-cases/queries/RecupererListeAidantsMediateurs'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Filtre géographique recoupé avec le scope (#2372 RG8) : la requête est valide pour chaque combinaison
// (le loader renvoie un ErrorReadModel en cas d'échec SQL).
describe('liste des aidants et médiateurs loader : filtre géographique recoupé avec le scope', () => {
  it.each<Readonly<{ geographique: FiltreGeographique; scopeFiltre: ScopeFiltre }>>([
    { geographique: { code: '75', type: 'departement' }, scopeFiltre: { id: 21, type: 'reseau' } },
    { geographique: { code: '246900575', type: 'epci' }, scopeFiltre: { id: 21, type: 'reseau' } },
    { geographique: { code: '75', type: 'departement' }, scopeFiltre: { id: 7, type: 'structure' } },
    { geographique: { code: '69', type: 'departement' }, scopeFiltre: { codes: ['69'], type: 'departemental' } },
  ])('en scope $scopeFiltre.type avec un filtre $geographique.type', async ({ geographique, scopeFiltre }) => {
    // WHEN
    const readModel = await new PrismaListeAidantsMediateursLoader().get({
      anciens: true,
      geographique,
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect(readModel).not.toHaveProperty('type', 'error')
  })
})

describe('liste des aidants et médiateurs loader : périmètre d’une structure co-porteuse', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('voit les aidants de sa structure et ceux des départements co-portés, pas ceux d’un département où elle est simple membre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnMediateur('Martin', 244601)
    await creerUnMediateur('Bernard', 244602)
    await creerUnMediateur('Petit', 244603)
    const filtres = {
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    } as const

    // WHEN
    const liste = await new PrismaListeAidantsMediateursLoader().get(filtres)
    const listeAvecFiltreDepartement = await new PrismaListeAidantsMediateursLoader().get({
      ...filtres,
      geographique: { code: '26', type: 'departement' },
    })
    const export_ = await new PrismaListeAidantsMediateursLoader().getForExport(filtres)

    // THEN
    expect(nomsDesAidants(liste)).toStrictEqual(['Bernard', 'Martin'])
    expect(nomsDesAidants(listeAvecFiltreDepartement)).toStrictEqual([])
    expect(
      'type' in export_ ? [] : export_.map((aidant) => aidant.nom).sort((nomA, nomB) => nomA.localeCompare(nomB, 'fr'))
    ).toStrictEqual(['Bernard', 'Martin'])
  })
})

async function creerUnMediateur(nom: string, structureId: number): Promise<void> {
  const personneId = await creerUnePersonne({ is_mediateur: true, nom })
  await creerUnePersonneAffectation({ personne_id: personneId, structure_id: structureId, type: 'structure_emploi' })
}

function nomsDesAidants(readModel: Awaited<ReturnType<PrismaListeAidantsMediateursLoader['get']>>): Array<string> {
  return 'type' in readModel
    ? []
    : readModel.aidants.map((aidant) => aidant.nom).sort((nomA, nomB) => nomA.localeCompare(nomB, 'fr'))
}
