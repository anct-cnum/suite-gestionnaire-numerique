import { describe, expect, it } from 'vitest'

import { PrismaPostesConseillerNumeriqueLoader } from './PrismaPostesConseillerNumeriqueLoader'
import * as historiqueSource from './shared/historiqueSource'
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
