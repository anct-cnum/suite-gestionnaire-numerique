import { screen } from '@testing-library/react'
import { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'

import DispositifsPage from './dispositifs/page'
import LieuxPage from './lieux/page'
import OutilMinPage from './outils-numeriques/min/page'
import OutilsNumeriquesPage from './outils-numeriques/page'
import VitrineHomePage from './page'
import { renderComponent } from '@/components/testHelper'

describe('images de la vitrine (RGAA 1.2 et 1.3)', () => {
  it.each([
    {
      alternativesConservees: [
        'La Coop de la médiation numérique',
        'Cartographie Nationale',
        'Aidants Connect',
        'Conseillers Numériques',
        'MedNum',
        'Data Inclusion',
      ],
      intention: 'accueil',
      page: VitrineHomePage,
    },
    {
      alternativesConservees: ['Numi Hub Normandie', 'Cartographie Nationale'],
      intention: 'lieux',
      page: LieuxPage,
    },
    {
      alternativesConservees: [],
      intention: 'dispositifs',
      page: DispositifsPage,
    },
    {
      alternativesConservees: [],
      intention: 'outil Mon Inclusion Numérique',
      page: OutilMinPage,
    },
    {
      alternativesConservees: [],
      intention: 'outils numériques',
      page: OutilsNumeriquesPage,
    },
  ])(
    'page $intention : seules les images porteuses d’information gardent une alternative, les autres sont ignorées',
    ({ alternativesConservees, page: Page }: CasDePage) => {
      // WHEN
      renderComponent(<Page />)

      // THEN
      const alternatives = screen.queryAllByRole('img').map((image) => image.getAttribute('alt'))
      expect(alternatives).toStrictEqual(alternativesConservees)
      screen.getAllByRole('presentation', { hidden: true }).forEach((image) => {
        expect(image.getAttribute('alt')).toBe('')
        expect(image.getAttribute('aria-hidden')).toBe('true')
      })
    }
  )
})

type CasDePage = Readonly<{
  alternativesConservees: ReadonlyArray<string>
  intention: string
  page(): ReactElement
}>
