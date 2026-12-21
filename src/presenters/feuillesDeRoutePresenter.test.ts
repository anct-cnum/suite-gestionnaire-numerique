import { describe, expect, it } from 'vitest'

import { feuillesDeRoutePresenter } from './feuillesDeRoutePresenter'
import { feuillesDeRouteReadModelFactory } from '@/use-cases/testHelper'

describe('feuilles de route presenter', () => {
  it('quand la description enregistrée d’une action contient du HTML malveillant, alors elle est assainie pour l’affichage', () => {
    // GIVEN
    const readModel = feuillesDeRouteReadModelFactory()
    const [feuilleDeRoute] = readModel.feuillesDeRoute
    const [action] = feuilleDeRoute.actions
    const readModelAvecDescriptionMalveillante = {
      ...readModel,
      feuillesDeRoute: [
        {
          ...feuilleDeRoute,
          actions: [
            {
              ...action,
              description: '<p>Contenu légitime</p><script>alert("xss")</script><img src="x" onerror="alert(1)">',
            },
          ],
        },
      ],
    }

    // WHEN
    const viewModel = feuillesDeRoutePresenter(readModelAvecDescriptionMalveillante)

    // THEN
    expect(viewModel.feuillesDeRoute[0].actions[0].description).toBe('<p>Contenu légitime</p>')
  })
})
