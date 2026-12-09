import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PiedDePage from './PiedDePage'
import { declarationDuSite, mentionPiedDePage } from '@/shared/declarationAccessibilite'

describe('pied de page', () => {
  it.each([
    { intention: 'la vitrine', vitrine: true },
    { intention: 'l’application connectée', vitrine: false },
  ])('sur $intention, porte explicitement le rôle contentinfo (RGAA 12.6)', ({ vitrine }) => {
    // WHEN
    render(<PiedDePage vitrine={vitrine} />)

    // THEN
    expect(screen.getByRole('contentinfo')).toHaveAttribute('role', 'contentinfo')
  })

  it.each([
    {
      intention: 'sur la vitrine, reprend l’état de la déclaration du site vitrine',
      mention: 'Accessibilité : partiellement conforme',
      vitrine: true,
    },
    {
      intention: 'dans l’application connectée, garde la mention de l’application',
      mention: 'Accessibilité : non conforme',
      vitrine: false,
    },
  ])('$intention', ({ mention, vitrine }) => {
    // WHEN
    render(<PiedDePage vitrine={vitrine} />)

    // THEN
    const piedDePage = screen.getByRole('contentinfo')
    const lienAccessibilite = within(piedDePage).getByRole('link', { name: mention })
    expect(lienAccessibilite).toHaveAttribute('href', '/accessibilite')
    expect(mention).toBe(mentionPiedDePage(declarationDuSite(vitrine)))
  })

  it('sur la vitrine, propose en premier un lien vers le plan du site (RGAA 12.1)', () => {
    // WHEN
    render(<PiedDePage vitrine />)

    // THEN
    const piedDePage = screen.getByRole('contentinfo')
    const lienPlan = within(piedDePage).getByRole('link', { name: 'Plan du site' })
    expect(lienPlan).toHaveAttribute('href', '/plan-du-site')
    expect(lienPlan).toHaveClass('fr-footer__bottom-link')
    const intitules = within(piedDePage)
      .getAllByRole('link')
      .map((lien) => lien.textContent)
    const position = intitules.indexOf('Plan du site')
    expect(intitules.slice(position - 1, position + 2)).toStrictEqual([
      'data.gouv.fr',
      'Plan du site',
      'Accessibilité : partiellement conforme',
    ])
  })

  it('dans l’application connectée, ne propose pas de lien vers le plan du site', () => {
    // WHEN
    render(<PiedDePage />)

    // THEN
    const piedDePage = screen.getByRole('contentinfo')
    expect(within(piedDePage).queryByRole('link', { name: 'Plan du site' })).not.toBeInTheDocument()
  })

  it('sur la vitrine, le logo ramène à l’accueil de la vitrine avec un intitulé explicite', () => {
    // WHEN
    render(<PiedDePage vitrine />)

    // THEN
    const piedDePage = screen.getByRole('contentinfo')
    const lienAccueil = within(piedDePage).getByRole('link', {
      name: "République Française - Retour à l'accueil Inclusion Numérique",
    })
    expect(lienAccueil).toHaveAttribute('href', '/')
    expect(lienAccueil).not.toHaveAttribute('title')
    expect(within(lienAccueil).getByText('République', { exact: false })).toHaveAttribute('aria-hidden', 'true')
  })

  it('afficher le pied de page', () => {
    // WHEN
    render(<PiedDePage />)

    // THEN
    const piedDePage = screen.getByRole('contentinfo')
    const lienAccueil = within(piedDePage).getByRole('link', { name: 'République Française' })
    expect(lienAccueil).toHaveAttribute('href', '/tableau-de-bord')
    expect(lienAccueil).toHaveAttribute('title', 'Accueil')

    const lists = within(piedDePage).getAllByRole('list')

    const liensEtat = within(lists[0]).getAllByRole('listitem')
    expect(liensEtat).toHaveLength(4)

    const lienLegifrance = within(liensEtat[0]).getByRole('link', { name: 'legifrance.gouv.fr' })
    expect(lienLegifrance).toHaveAttribute('href', 'https://legifrance.gouv.fr')
    expect(lienLegifrance).toOpenInNewTab('legifrance.gouv.fr')

    const lienGouvernement = within(liensEtat[1]).getByRole('link', { name: 'gouvernement.fr' })
    expect(lienGouvernement).toHaveAttribute('href', 'https://gouvernement.fr')
    expect(lienGouvernement).toOpenInNewTab('gouvernement.fr')

    const lienServicePublic = within(liensEtat[2]).getByRole('link', { name: 'service-public.fr' })
    expect(lienServicePublic).toHaveAttribute('href', 'https://service-public.fr')
    expect(lienServicePublic).toOpenInNewTab('service-public.fr')

    const lienDataGouv = within(liensEtat[3]).getByRole('link', { name: 'data.gouv.fr' })
    expect(lienDataGouv).toHaveAttribute('href', 'https://data.gouv.fr')
    expect(lienDataGouv).toOpenInNewTab('data.gouv.fr')

    const liensReglementaires = within(lists[1]).getAllByRole('listitem')
    expect(liensReglementaires).toHaveLength(5)

    const lienAccessibilite = within(liensReglementaires[0]).getByRole('link', {
      name: 'Accessibilité : non conforme',
    })
    expect(lienAccessibilite).toHaveAttribute('href', '/accessibilite')

    const lienMentionsLegales = within(liensReglementaires[1]).getByRole('link', { name: 'Mentions légales' })
    expect(lienMentionsLegales).toHaveAttribute('href', '/mentions-legales')

    const lienCodeSource = within(liensReglementaires[4]).getByRole('link', { name: 'Code source' })
    expect(lienCodeSource).toHaveAttribute('href', 'https://github.com/anct-cnum/suite-gestionnaire-numerique')
    expect(lienCodeSource).toOpenInNewTab('Code source')

    const licence = within(piedDePage).getByText(
      'Sauf mention explicite de propriété intellectuelle détenue par des tiers, les contenus de ce site sont proposés sous',
      { selector: 'p' }
    )
    const lienLicence = within(licence).getByRole('link', { name: 'licence etalab-2.0' })
    expect(lienLicence).toHaveAttribute('href', 'https://github.com/etalab/licence-ouverte/blob/master/LO.md')
    expect(lienLicence).toOpenInNewTab('licence etalab-2.0')
  })
})
