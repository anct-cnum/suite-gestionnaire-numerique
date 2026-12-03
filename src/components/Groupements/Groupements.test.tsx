import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Groupements from './Groupements'

describe('liste des groupements', () => {
  it('affiche chaque groupement avec son type, son périmètre et un lien vers sa fiche', () => {
    // WHEN
    render(
      <Groupements
        viewModel={[
          { id: 1, lien: '/groupements/1', nom: 'Hinaura', perimetre: 'Auvergne-Rhône-Alpes', type: 'Hub' },
          {
            id: 21,
            lien: '/groupements/21',
            nom: 'La Poste',
            perimetre: '137 structures rattachées',
            type: 'Grand réseau',
          },
        ]}
      />
    )

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Groupements' })).toBeInTheDocument()
    const lignes = screen.getAllByRole('row')
    expect(lignes).toHaveLength(3)
    expect(within(lignes[1]).getByRole('link', { name: 'Hinaura' })).toHaveAttribute('href', '/groupements/1')
    expect(within(lignes[1]).getByRole('cell', { name: 'Hub' })).toBeInTheDocument()
    expect(within(lignes[1]).getByRole('cell', { name: 'Auvergne-Rhône-Alpes' })).toBeInTheDocument()
    expect(within(lignes[2]).getByRole('link', { name: 'La Poste' })).toHaveAttribute('href', '/groupements/21')
    expect(within(lignes[2]).getByRole('cell', { name: '137 structures rattachées' })).toBeInTheDocument()
  })
})
