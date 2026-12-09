import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import VitrineHomePage from './page'

describe('page d’accueil de la vitrine', () => {
  it('le bouton « Accéder à la plateforme » mène à Mon Inclusion Numérique', () => {
    // WHEN
    render(<VitrineHomePage />)

    // THEN
    const lien = screen.getByRole('link', { name: 'Accéder à la plateforme' })
    expect(lien).toHaveAttribute('href', 'https://mon.inclusion-numerique.anct.gouv.fr/')
  })

  it('les titres suivent la structure de la page : les blocs de l’enjeu sont des titres de niveau 3 (RGAA 9.1)', () => {
    // WHEN
    render(<VitrineHomePage />)

    // THEN
    const titres = screen
      .getAllByRole('heading')
      .map((titre) => `${titre.tagName} ${titre.textContent.replace(/\s+/g, ' ').trim()}`)
    expect(titres).toStrictEqual([
      'H1 Inclusion Numérique',
      "H2 Quel enjeu pour l'inclusion numérique aujourd'hui en France ?",
      'H3 Des inégalités numériques persistantes dans notre société',
      "H3 Une approche renouvelée de l'inclusion numérique",
      "H3 Permettre à toutes, tous, sans distinction, d'utiliser le numérique pour accroître son bien-être et " +
        "favoriser son pouvoir d'agir dans la société.",
      "H2 Comprendre et découvrir l'inclusion numérique de proximité",
      "H3 Les lieux d'inclusion numérique sur le territoire",
      "H3 Les dispositifs de l'inclusion numérique",
      "H3 Les données et les études de l'inclusion numérique",
      "H3 Les outils pour les professionnels de l'inclusion numérique",
      'H2 Comment participer à une gouvernance territoriale ?',
      'H2 Qui sommes nous ?',
    ])
  })
})
