import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import AccueilGroupement from './AccueilGroupement'

describe('accueil de l’espace groupement', () => {
  it.each([
    {
      attendu: 'Bienvenue sur l’espace de pilotage de votre réseau - La Poste',
      groupement: 'La Poste',
      type: 'réseau' as const,
    },
    {
      attendu: 'Bienvenue sur l’espace de pilotage de votre hub - Hinaura',
      groupement: 'Hinaura',
      type: 'hub' as const,
    },
    {
      attendu: 'Aucun groupement n’est rattaché à votre compte.',
      groupement: null,
      type: 'réseau' as const,
    },
  ])('affiche « $attendu »', ({ attendu, groupement, type }) => {
    // WHEN
    render(<AccueilGroupement groupement={groupement} prenom="Camille" type={type} />)

    // THEN
    expect(screen.getByText(attendu)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Bonjour Camille' })).toBeInTheDocument()
  })
})
