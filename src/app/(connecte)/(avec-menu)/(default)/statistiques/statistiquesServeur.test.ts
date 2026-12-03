import { describe, expect, it } from 'vitest'

import { construireFiltres } from './statistiquesServeur'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('filtre département des statistiques', () => {
  it.each<Readonly<{ attendu: ReadonlyArray<string> | undefined; intention: string; scopeFiltre: ScopeFiltre }>>([
    { attendu: ['69', '75'], intention: 'un administrateur garde ses départements', scopeFiltre: { type: 'national' } },
    {
      attendu: ['69'],
      intention: 'un gestionnaire limité à des départements ne garde que les siens',
      scopeFiltre: { codes: ['01', '69'], type: 'departemental' },
    },
    {
      attendu: ['69', '75'],
      intention: 'un grand réseau garde ses départements, recoupés avec ses structures (#2372 RG8)',
      scopeFiltre: { id: 21, type: 'reseau' },
    },
    {
      attendu: undefined,
      intention: 'un gestionnaire de structure ne filtre pas par département',
      scopeFiltre: { id: 7, type: 'structure' },
    },
  ])('$intention', ({ attendu, scopeFiltre }) => {
    // WHEN
    const filtres = construireFiltres({ departements: '69,75' }, scopeFiltre, '2026-12-03')

    // THEN
    expect(filtres.departements).toStrictEqual(attendu)
  })
})
