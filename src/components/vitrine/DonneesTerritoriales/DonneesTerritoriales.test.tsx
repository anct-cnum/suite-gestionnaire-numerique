import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import DonneesTerritoriales from './DonneesTerritoriales'
import { renderComponent, simulerResizeObserver } from '../../testHelper'

// eslint-disable-next-line vitest/prefer-import-in-mock
vi.mock('next/navigation', () => ({
  useRouter: vi.fn<() => object>().mockReturnValue({
    back: vi.fn<() => void>(),
    prefetch: vi.fn<() => void>(),
    push: vi.fn<(url: string) => void>(),
    refresh: vi.fn<() => void>(),
    replace: vi.fn<() => void>(),
  }),
}))

describe('page d’accueil des données territoriales', () => {
  it('« Voir les données nationales » est un lien vers la synthèse nationale, avec l’apparence du bouton DSFR (RGAA 7.1)', () => {
    // GIVEN
    simulerResizeObserver()

    // WHEN
    renderComponent(<DonneesTerritoriales departements={[]} />)

    // THEN
    const lien = screen.getByRole('link', { name: 'Voir les données nationales' })
    expect(lien).toHaveAttribute('href', '/donnees-territoriales/synthese-et-indicateurs/national')
    expect(lien).toHaveClass('fr-btn fr-btn--tertiary fr-btn--icon-right fr-icon-arrow-right-line')
    expect(screen.queryByRole('button', { name: 'Voir les données nationales' })).not.toBeInTheDocument()
  })

  it('ouvrir le lien dans un nouvel onglet laisse la page telle quelle', () => {
    // GIVEN
    simulerResizeObserver()
    renderComponent(<DonneesTerritoriales departements={[]} />)

    // WHEN
    fireEvent.click(screen.getByRole('link', { name: 'Voir les données nationales' }), { ctrlKey: true })

    // THEN
    expect(screen.getByRole('link', { name: 'Voir les données nationales' })).toBeInTheDocument()
    expect(screen.queryByText('Chargement…')).not.toBeInTheDocument()
  })

  it('suivre le lien affiche le chargement à sa place pendant la navigation', () => {
    // GIVEN
    simulerResizeObserver()
    renderComponent(<DonneesTerritoriales departements={[]} />)

    // WHEN
    fireEvent.click(screen.getByRole('link', { name: 'Voir les données nationales' }))

    // THEN
    expect(screen.queryByRole('link', { name: 'Voir les données nationales' })).not.toBeInTheDocument()
    expect(screen.getByText('Chargement…')).toBeInTheDocument()
  })
})
