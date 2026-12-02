import { describe, expect, it } from 'vitest'

import { donneesGroupementPresenter } from './donneesGroupementPresenter'

describe('chiffres clés du groupement (#2371)', () => {
  it('met en avant le mois en cours et reprend les chiffres dans le tableau', () => {
    // WHEN
    const viewModel = donneesGroupementPresenter(
      {
        accompagnementsMensuels: [1, 2, 3, 4, 5, 1200].map((nombre) => ({ mois: '', nombre })),
        nombreLieux: 1234,
        nombreMediateurs: 56,
        totalAccompagnements: 1215,
      },
      new Date('2026-06-15T12:00:00Z')
    )

    // THEN
    expect(viewModel.nombreLieux).toBe('1\u202f234')
    expect(viewModel.accompagnements.total).toBe('1\u202f215')
    expect(viewModel.accompagnements.repartition.map(({ mois }) => mois)).toStrictEqual([
      '01/26',
      '02/26',
      '03/26',
      '04/26',
      '05/26',
      '06/26',
    ])
    expect(viewModel.accompagnements.repartition.filter(({ estMoisCourant }) => estMoisCourant)).toHaveLength(1)
    expect(viewModel.accompagnements.repartition[5].estMoisCourant).toBe(true)
    expect(viewModel.tableau?.slice(0, 3)).toStrictEqual([
      ['Lieux d’inclusion numérique', '1\u202f234'],
      ['Médiateurs et aidants numériques', '56'],
      ['Accompagnements des 6 derniers mois', '1\u202f215'],
    ])
    expect(viewModel.tableau?.at(-1)).toStrictEqual([
      'Accompagnements – juin 2026 (mois en cours, incomplet)',
      '1\u202f200',
    ])
  })
})
