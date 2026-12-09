import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import LegendeDeTableau from './LegendeDeTableau'

describe('légende d’un tableau DSFR', () => {
  it('quand sa taille change (texte agrandi à 200 %, espacement redéfini), le DSFR la remesure pour qu’elle reste au-dessus du tableau (RGAA 10.4, 10.12)', () => {
    // GIVEN
    const changementDeTaille = observerLesChangementsDeTaille()
    const resize = vi.fn<(element: HTMLElement | null) => void>()
    vi.stubGlobal('dsfr', (element: HTMLElement | null) => ({
      tableCaption: {
        resize: () => {
          resize(element)
        },
      },
    }))
    afficherUnTableau()

    // WHEN
    changementDeTaille.signaler()

    // THEN
    expect(screen.getByRole('table', { name: 'Accompagnements par mois' })).toBeInTheDocument()
    expect(changementDeTaille.observe).toHaveBeenCalledExactlyOnceWith(screen.getByText('Accompagnements par mois'))
    expect(resize).toHaveBeenCalledExactlyOnceWith(screen.getByText('Accompagnements par mois'))
  })

  it('avant le démarrage du DSFR, qui ne la connaît pas encore, un changement de taille est sans effet', () => {
    // GIVEN
    const changementDeTaille = observerLesChangementsDeTaille()
    vi.stubGlobal('dsfr', () => null)
    afficherUnTableau()

    // WHEN
    changementDeTaille.signaler()

    // THEN
    expect(screen.getByRole('table', { name: 'Accompagnements par mois' })).toBeInTheDocument()
  })

  it('cesse d’observer sa taille une fois retirée de la page', () => {
    // GIVEN
    const changementDeTaille = observerLesChangementsDeTaille()
    const { unmount } = afficherUnTableau()

    // WHEN
    unmount()

    // THEN
    expect(changementDeTaille.disconnect).toHaveBeenCalledTimes(1)
  })
})

function afficherUnTableau(): ReturnType<typeof render> {
  return render(
    <table>
      <LegendeDeTableau>Accompagnements par mois</LegendeDeTableau>
      <tbody>
        <tr>
          <td>12</td>
        </tr>
      </tbody>
    </table>
  )
}

function observerLesChangementsDeTaille(): Readonly<{
  disconnect(): void
  observe(element: Element): void
  signaler(): void
}> {
  const disconnect = vi.fn<() => void>()
  const observe = vi.fn<(element: Element) => void>()
  let rappel = (): void => {
    // remplacé par le rappel du composant
  }
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect = disconnect
      observe = observe
      unobserve = vi.fn<() => void>()

      constructor(rappelDuComposant: () => void) {
        rappel = rappelDuComposant
      }
    }
  )
  return {
    disconnect,
    observe,
    signaler: () => {
      rappel()
    },
  }
}
