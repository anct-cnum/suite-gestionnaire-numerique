import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import ToolCard from './ToolCard'
import { renderComponent } from '../../testHelper'

describe('carte d’un outil', () => {
  it('l’icône et la capture d’écran illustrent le texte de la carte : elles sont décoratives', () => {
    // WHEN
    renderComponent(
      <ToolCard
        description="Description de l’outil"
        icon="/vitrine/outils/icon-coop.png"
        imageSrc="/vitrine/outils/visuel-coop.png"
        title="La Coop de la médiation numérique"
      />
    )

    // THEN
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    const images = screen.getAllByRole('presentation', { hidden: true })
    expect(images.map((image) => image.getAttribute('src'))).toStrictEqual([
      '/vitrine/outils/icon-coop.png',
      '/vitrine/outils/visuel-coop.png',
    ])
    images.forEach((image) => {
      expect(image.getAttribute('alt')).toBe('')
      expect(image.getAttribute('aria-hidden')).toBe('true')
    })
  })

  it('un lien interne s’ouvre dans le même onglet', () => {
    // WHEN
    renderComponent(
      <ToolCard
        buttonText="Découvrir Mon Inclusion Numérique"
        description="Description de l’outil"
        imageSrc="/vitrine/outils/visuel-min.png"
        link="/outils-numeriques/min"
        title="Mon inclusion Numérique"
      />
    )

    // THEN
    const lien = screen.getByRole('link', { name: 'Découvrir Mon Inclusion Numérique' })
    expect(lien.getAttribute('href')).toBe('/outils-numeriques/min')
    expect(lien.getAttribute('target')).toBeNull()
    expect(lien.getAttribute('title')).toBeNull()
  })

  it('un lien externe s’ouvre dans une nouvelle fenêtre et le signale', () => {
    // WHEN
    renderComponent(
      <ToolCard
        buttonText="Découvrir Aidants Connect"
        description="Description de l’outil"
        imageSrc="/vitrine/outils/visuel-aidants-connect.png"
        link="https://aidantsconnect.beta.gouv.fr/"
        title="Aidants Connect"
      />
    )

    // THEN
    const lien = screen.getByRole('link', { name: 'Découvrir Aidants Connect' })
    expect(lien.getAttribute('href')).toBe('https://aidantsconnect.beta.gouv.fr/')
    expect(lien.getAttribute('target')).toBe('_blank')
    expect(lien.getAttribute('title')).toBe('Découvrir Aidants Connect - nouvelle fenêtre')
  })
})
