import { describe, expect, it } from 'vitest'

import { gouvernancesSelecteurPresenteur } from './selecteurGouvernancePresenter'
import { Contexte } from '@/use-cases/queries/ResoudreContexte'

describe(gouvernancesSelecteurPresenteur, () => {
  it('transforme des codes département en options label/value', () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_departement', [
      { code: '01', type: 'departement' },
      { code: '75', type: 'departement' },
    ])

    // WHEN
    const options = gouvernancesSelecteurPresenteur(contexte)

    // THEN
    expect(options).toStrictEqual([
      { label: 'Ain - 01', value: '01' },
      { label: 'Paris - 75', value: '75' },
    ])
  })

  it('propose à une structure co-porteuse les seuls départements qu’elle co-porte', () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_structure', [
      { code: '42', type: 'structure' },
      { code: '05', type: 'coporteur' },
      { code: '26', type: 'membre' },
    ])

    // WHEN
    const options = gouvernancesSelecteurPresenteur(contexte)

    // THEN
    expect(options).toStrictEqual([{ label: 'Hautes-Alpes - 05', value: '05' }])
  })

  it('ne propose aucun département à une structure simple membre', () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_structure', [
      { code: '42', type: 'structure' },
      { code: '05', type: 'membre' },
      { code: '26', type: 'membre' },
    ])

    // WHEN
    const options = gouvernancesSelecteurPresenteur(contexte)

    // THEN
    expect(options).toStrictEqual([])
  })

  it('propose à un gestionnaire région tous les départements de sa région', () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_region', [
      { code: '93', type: 'region' },
      { code: '05', type: 'coporteur' },
      { code: '13', type: 'membre' },
    ])

    // WHEN
    const options = gouvernancesSelecteurPresenteur(contexte)

    // THEN
    expect(options.map((option) => option.value)).toStrictEqual(['05', '13'])
  })

  it('retourne une liste vide si aucun code', () => {
    // GIVEN / WHEN / THEN
    expect(gouvernancesSelecteurPresenteur(new Contexte('gestionnaire_departement', []))).toStrictEqual([])
  })
})
