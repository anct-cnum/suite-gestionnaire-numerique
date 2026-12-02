import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import GouvernancesDetails from './GouvernancesDetails'

describe('détails des gouvernances', () => {
  it.each([
    { attendu: 1, avecLien: true, intention: 'consultables : un lien par gouvernance' },
    { attendu: 0, avecLien: false, intention: 'non consultables (espace groupement) : aucun lien' },
  ])('$intention', ({ attendu, avecLien }) => {
    // WHEN
    render(<GouvernancesDetails avecLien={avecLien} details={[gouvernance]} />)

    // THEN
    expect(screen.getByText('69 - Rhône')).toBeInTheDocument()
    expect(screen.queryAllByRole('link', { name: 'Gouvernance' })).toHaveLength(attendu)
  })
})

const gouvernance = {
  actionCount: 0,
  coFinancementMontant: 0,
  coporteurCount: 1,
  departementCode: '69',
  departementNom: 'Rhône',
  departementRegion: 'Auvergne-Rhône-Alpes',
  dotationEtatMontant: 0,
  feuilleDeRouteCount: 0,
  membreCount: 3,
  montantEngager: [],
}
