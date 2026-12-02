import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import FinancementsStructure from './FinancementsStructure'

describe('financements d’un groupement (#2371)', () => {
  const libelles = {
    afficherNombre: true,
    aucunFinancement: 'Aucun financement engagé pour les structures de votre réseau.',
    sousTitre: 'Chiffres clés des financements des structures du réseau',
  }

  it('affiche le sous-titre du groupement, le nombre de financements, et aucun lien vers les demandes', () => {
    // WHEN
    render(
      <FinancementsStructure
        libelles={libelles}
        viewModel={{
          nombreDeFinancementsEngagesParLEtat: 0,
          totalFinancements: '1,24 M€',
          ventilationSubventionsParEnveloppe: [
            {
              color: 'a',
              couleurGraphique: '#000',
              label: 'Conseiller Numérique - 2024 - État',
              montant: 1,
              total: '980 000 €',
            },
            {
              color: 'b',
              couleurGraphique: '#111',
              label: 'Conseiller Numérique - Plan France Relance - État',
              montant: 1,
              total: '260 000 €',
            },
          ],
        }}
      />
    )

    // THEN
    expect(screen.getByText('Chiffres clés des financements des structures du réseau')).toBeInTheDocument()
    expect(screen.getByText('1,24 M€')).toBeInTheDocument()
    expect(screen.getByText('comprenant 2 financements')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Les demandes en cours' })).not.toBeInTheDocument()
  })

  it('sans financement, affiche le message du groupement', () => {
    // WHEN
    render(
      <FinancementsStructure
        libelles={libelles}
        viewModel={{
          nombreDeFinancementsEngagesParLEtat: 0,
          totalFinancements: '0 €',
          ventilationSubventionsParEnveloppe: [],
        }}
      />
    )

    // THEN
    expect(screen.getByText('Aucun financement engagé pour les structures de votre réseau.')).toBeInTheDocument()
  })
})
