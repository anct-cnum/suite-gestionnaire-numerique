import { describe, expect, it } from 'vitest'

import { PrismaListeAidantsMediateursLoader } from './PrismaListeAidantsMediateursLoader'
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
