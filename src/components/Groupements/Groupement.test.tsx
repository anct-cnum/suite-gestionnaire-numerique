import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Groupement from './Groupement'
import { renderComponent } from '../testHelper'
import { GroupementViewModel } from '@/presenters/groupementsPresenter'

// La fiche d'un grand réseau est consultée par l'administrateur, qui ne gère plus ses structures : c'est le rôle
// du gestionnaire du réseau (#2473, RG2).
describe('fiche d’un grand réseau', () => {
  it('liste ses structures rattachées et détachées, sans ajout ni détachement', () => {
    // WHEN
    renderComponent(<Groupement viewModel={viewModelFactory()} />)

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'La Poste' })).toBeInTheDocument()
    expect(screen.getByText('Grand réseau')).toBeInTheDocument()
    const rattachees = screen.getByRole('table', { name: 'Structures rattachées' })
    expect(
      within(rattachees)
        .getAllByRole('columnheader')
        .map((enTete) => enTete.textContent)
    ).toStrictEqual(['Structure', 'SIRET', 'Commune', 'Origine'])
    expect(within(rattachees).getByRole('link', { name: 'Bureau de Lyon' })).toHaveAttribute('href', '/structure/1')
    expect(within(rattachees).getByRole('cell', { name: 'Import' })).toBeInTheDocument()
    const detachees = screen.getByRole('table', { name: 'Structures détachées' })
    expect(
      within(detachees)
        .getAllByRole('columnheader')
        .map((enTete) => enTete.textContent)
    ).toStrictEqual(['Structure', 'SIRET', 'Commune', 'Détachée le'])
    expect(within(detachees).getByRole('cell', { name: '01/01/1970' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Rattacher une structure' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('sans structure rattachée ni détachée, le dit', () => {
    // WHEN
    renderComponent(<Groupement viewModel={viewModelFactory({ structuresDetachees: [], structuresRattachees: [] })} />)

    // THEN
    expect(screen.getByRole('heading', { level: 2, name: 'Structures rattachées (0)' })).toBeInTheDocument()
    expect(screen.getByText('Aucune structure n’est rattachée à ce réseau.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})

function viewModelFactory(override?: Partial<GroupementViewModel>): GroupementViewModel {
  return {
    nom: 'La Poste',
    structuresDetachees: [
      {
        detacheeLe: '01/01/1970',
        id: 2,
        lien: '/structure/2',
        localisation: '',
        nom: 'Bureau fermé',
        origine: 'Ajout manuel',
        siret: '-',
      },
    ],
    structuresRattachees: [
      {
        detacheeLe: '',
        id: 1,
        lien: '/structure/1',
        localisation: 'Lyon (69)',
        nom: 'Bureau de Lyon',
        origine: 'Import',
        siret: '35600000000048',
      },
    ],
    type: 'Grand réseau',
    ...override,
  }
}
