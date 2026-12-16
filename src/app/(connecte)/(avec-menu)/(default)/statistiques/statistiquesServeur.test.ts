import { describe, expect, it } from 'vitest'

import { construireFiltres, recupererStatistiques } from './statistiquesServeur'
import { PrismaStatistiquesCoopLoader } from '@/gateways/PrismaStatistiquesCoopLoader'
import { StatistiquesFilters } from '@/use-cases/queries/RecupererStatistiquesCoop'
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
      attendu: ['69'],
      intention: 'une structure co-porteuse ne garde que les départements qu’elle co-porte',
      scopeFiltre: { codesCoportes: ['01', '69'], id: 7, type: 'structure_et_departements' },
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

describe('périmètre des activités comptées dans les statistiques', () => {
  it.each<
    Readonly<{
      attendu: Pick<StatistiquesFilters, 'departements' | 'departementsOuStructureEmployeuse' | 'structuresEmployeuses'>
      departements?: string
      intention: string
      scopeFiltre: ScopeFiltre
    }>
  >([
    {
      attendu: {
        departements: undefined,
        departementsOuStructureEmployeuse: { departements: ['05'], structureEmployeuse: 7 },
        structuresEmployeuses: undefined,
      },
      intention: 'une structure co-porteuse : les départements co-portés ou sa structure',
      scopeFiltre: { codesCoportes: ['05'], id: 7, type: 'structure_et_departements' },
    },
    {
      attendu: { departements: ['05'], departementsOuStructureEmployeuse: undefined, structuresEmployeuses: undefined },
      departements: '05,26',
      intention: 'une structure co-porteuse qui choisit un de ses départements : ce seul département',
      scopeFiltre: { codesCoportes: ['05'], id: 7, type: 'structure_et_departements' },
    },
    {
      attendu: {
        departements: ['01', '69'],
        departementsOuStructureEmployeuse: undefined,
        structuresEmployeuses: undefined,
      },
      intention: 'un gestionnaire limité à des départements : ses départements',
      scopeFiltre: { codes: ['01', '69'], type: 'departemental' },
    },
    {
      attendu: { departements: undefined, departementsOuStructureEmployeuse: undefined, structuresEmployeuses: ['0'] },
      intention: 'un périmètre départemental vide : aucune activité, jamais la vue nationale',
      scopeFiltre: { codes: [], type: 'departemental' },
    },
    {
      attendu: { departements: undefined, departementsOuStructureEmployeuse: undefined, structuresEmployeuses: ['7'] },
      intention: 'un gestionnaire de structure : sa structure',
      scopeFiltre: { id: 7, type: 'structure' },
    },
  ])('$intention', async ({ attendu, departements, scopeFiltre }) => {
    // GIVEN
    const recuperer = vi
      .spyOn(PrismaStatistiquesCoopLoader.prototype, 'recupererStatistiques')
      .mockRejectedValueOnce(new Error('interrompu après la construction des filtres'))
    const filtres = construireFiltres({ departements }, scopeFiltre, '2026-12-03')

    // WHEN
    await recupererStatistiques(filtres)

    // THEN
    const filtresCoop = recuperer.mock.calls[0]?.[0]
    expect({
      departements: filtresCoop?.departements,
      departementsOuStructureEmployeuse: filtresCoop?.departementsOuStructureEmployeuse,
      structuresEmployeuses: filtresCoop?.structuresEmployeuses,
    }).toStrictEqual(attendu)
  })
})
