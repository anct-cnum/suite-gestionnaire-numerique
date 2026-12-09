import { screen } from '@testing-library/react'
import { ReactElement } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import AccessibilitePage from './accessibilite/page'
import DispositifsPage from './dispositifs/page'
import LieuxPage from './lieux/page'
import OutilMinPage from './outils-numeriques/min/page'
import OutilsNumeriquesPage from './outils-numeriques/page'
import VitrineHomePage from './page'
import { renderComponent, simulerResizeObserver } from '@/components/testHelper'
import ResumeFeuilleDeRouteVitrine from '@/components/vitrine/FeuilleDeRoute/ResumeFeuilleDeRouteVitrine'
import LieuxInclusionVitrine from '@/components/vitrine/LieuxInclusion/LieuxInclusionVitrine'
import SectionCartographie from '@/components/vitrine/SyntheseEtIndicateurs/SectionCartographie'
import { epochTime } from '@/shared/testHelper'

const intitulesGeneriques = [
  'En savoir plus',
  'Voir la ressource',
  'Voir la cartographie',
  'La cartographie',
  'Ouvrir le pdf',
  'Se connecter',
]

function LieuxInclusion(): ReactElement {
  return (
    <LieuxInclusionVitrine
      viewModel={{
        categoryGenerationDate: epochTime,
        lieuxConseillerNumeriques: 1,
        lieuxFranceService: 1,
        nombreLabellisesOuHabilites: 1,
        nombreLieuxInclusion: 1,
        territoriesFRR: 1,
        territoriesPrioritaires: 1,
        territoriesQPV: 1,
      }}
    />
  )
}

describe('liens de la vitrine (RGAA 6.1 et 13.2)', () => {
  beforeEach(() => {
    // Le tableau de l'échantillon de la déclaration d'accessibilité observe la largeur de son cadre
    simulerResizeObserver()
  })

  it.each([
    { intention: 'accueil', page: VitrineHomePage },
    { intention: 'lieux', page: LieuxPage },
    { intention: 'dispositifs', page: DispositifsPage },
    { intention: 'outils numériques', page: OutilsNumeriquesPage },
    { intention: 'outil Mon Inclusion Numérique', page: OutilMinPage },
    { intention: 'déclaration d’accessibilité', page: AccessibilitePage },
    { intention: 'lieux d’inclusion des données territoriales', page: LieuxInclusion },
    { intention: 'synthèse des données territoriales', page: SectionCartographie },
  ])(
    'page $intention : chaque lien ouvrant une nouvelle fenêtre le signale dans un title qui reprend son intitulé',
    ({ page: Page }: CasDePage) => {
      // WHEN
      renderComponent(<Page />)

      // THEN
      const liensNouvelleFenetre = screen
        .getAllByRole('link')
        .filter((lien) => lien.getAttribute('target') === '_blank')
      expect(liensNouvelleFenetre.length).toBeGreaterThan(0)
      liensNouvelleFenetre.forEach((lien) => {
        expect(lien.getAttribute('title')).toBe(`${lien.textContent.trim()} - nouvelle fenêtre`)
      })
    }
  )

  it.each([
    { intention: 'accueil', page: VitrineHomePage },
    { intention: 'lieux', page: LieuxPage },
    { intention: 'dispositifs', page: DispositifsPage },
    { intention: 'outils numériques', page: OutilsNumeriquesPage },
    { intention: 'outil Mon Inclusion Numérique', page: OutilMinPage },
    { intention: 'lieux d’inclusion des données territoriales', page: LieuxInclusion },
    { intention: 'synthèse des données territoriales', page: SectionCartographie },
  ])('page $intention : aucun lien ne porte un intitulé générique', ({ page: Page }: CasDePage) => {
    // WHEN
    renderComponent(<Page />)

    // THEN
    const intitules = screen.getAllByRole('link').map((lien) => lien.textContent.trim())
    intitulesGeneriques.forEach((intituleGenerique) => {
      expect(intitules).not.toContain(intituleGenerique)
    })
  })

  it('page outils numériques : chaque outil a un lien explicite, celui de Mon Inclusion Numérique reste dans l’onglet', () => {
    // WHEN
    renderComponent(<OutilsNumeriquesPage />)

    // THEN
    const lienMin = screen.getByRole('link', { name: 'Découvrir Mon Inclusion Numérique' })
    expect(lienMin.getAttribute('href')).toBe('/outils-numeriques/min')
    expect(lienMin.getAttribute('target')).toBeNull()
    expect(screen.getByRole('link', { name: 'Découvrir La Coop de la médiation numérique' }).getAttribute('href')).toBe(
      'https://coop-numerique.anct.gouv.fr/'
    )
    expect(
      screen.getByRole('link', { name: "Découvrir Les Bases du numérique d'intérêt général" }).getAttribute('href')
    ).toBe('https://lesbases.anct.gouv.fr/')
    expect(
      screen
        .getByRole('link', { name: "Découvrir la cartographie des lieux d'inclusion numérique" })
        .getAttribute('href')
    ).toBe('https://cartographie.societenumerique.gouv.fr')
    expect(screen.getByRole('link', { name: 'Découvrir Aidants Connect' }).getAttribute('href')).toBe(
      'https://aidantsconnect.beta.gouv.fr/'
    )
  })

  it('page outil Mon Inclusion Numérique : aucun lien n’annonce un formulaire de gouvernance inaccessible au public', () => {
    // WHEN
    renderComponent(<OutilMinPage />)

    // THEN
    expect(screen.queryByRole('link', { name: 'Accéder au formulaire' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Comment participer à une gouvernance territoriale ?' })
    ).not.toBeInTheDocument()
  })

  it('feuille de route : le lien de téléchargement nomme la feuille de route, son format et son poids, sans nouvelle fenêtre', () => {
    // WHEN
    renderComponent(
      <ResumeFeuilleDeRouteVitrine
        feuilleDeRoute={{
          actions: [],
          links: { ajouter: '/ajouter', detail: '/detail' },
          nom: 'Feuille de route inclusion numérique du Rhône',
          nombreDActionsAttachees: '0 action attachée à cette feuille de route',
          pieceJointe: {
            detail: 'PDF – 1,6 Mo',
            href: '/fichier/feuille-de-route.pdf',
            metadonnee: 'Le 01/01/1970.',
            nom: 'feuille-de-route.pdf',
            source: 'Document fourni par le territoire, mis en ligne le 01/01/1970.',
          },
          totaux: { budget: '0 €', coFinancement: '0 €', financementAccorde: '0 €' },
          uid: 'feuilleDeRouteFooId',
          wordingDetailDuBudget: '',
          wordingNombreCofinanceursEtBeneficiaires: '',
        }}
      />
    )

    // THEN
    const lien = screen.getByRole('link', {
      name: 'Télécharger la feuille de route « Feuille de route inclusion numérique du Rhône » PDF – 1,6 Mo',
    })
    expect(lien.getAttribute('href')).toBe('/fichier/feuille-de-route.pdf')
    expect(lien.hasAttribute('download')).toBe(true)
    expect(lien.getAttribute('target')).toBeNull()
  })
})

type CasDePage = Readonly<{
  intention: string
  page(): ReactElement
}>
