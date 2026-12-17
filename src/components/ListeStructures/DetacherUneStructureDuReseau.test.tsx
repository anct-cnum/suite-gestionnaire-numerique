import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import DetacherUneStructureDuReseau from './DetacherUneStructureDuReseau'
import { renderComponent } from '../testHelper'

describe('détacher une structure du réseau (#2444)', () => {
  it('demande confirmation en nommant la structure retirée du groupement (T3)', () => {
    // WHEN
    afficherLaModale()

    // THEN
    const modale = screen.getByRole('dialog', { name: 'Détacher cette structure de votre réseau ?' })
    expect(modale.getAttribute('aria-modal')).toBe('true')
    const texte = screen.getByText(/sera retirée de votre groupement/u)
    expect(texte.textContent).toBe(
      'Click connect sera retirée de votre groupement. Ses lieux, aidants et médiateurs, postes de conseiller ' +
        'numérique et statistiques ne seront plus visibles dans votre espace. Vous pourrez la rajouter plus tard ' +
        'depuis le bouton « Ajouter une structure ».'
    )
    expect(modale.getAttribute('aria-describedby')).toBe(texte.id)
    expect(screen.getByRole('button', { name: 'Fermer la fenêtre de confirmation' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Annuler' })).toHaveFocus()
  })

  it('à l’ouverture, le focus va sur « Annuler » avec un contour visible, même après un clic à la souris', () => {
    // GIVEN
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')

    // WHEN
    afficherLaModale()

    // THEN
    const annuler = screen.getByRole('button', { name: 'Annuler' })
    expect(annuler).toHaveFocus()
    const focusSurAnnuler = focus.mock.contexts.findLastIndex((element) => element === annuler)
    expect(focus.mock.calls[focusSurAnnuler]).toStrictEqual([{ focusVisible: true }])
    focus.mockRestore()
  })

  it('au clavier, « Annuler » précède « Détacher la structure », comme à l’écran', async () => {
    // GIVEN
    afficherLaModale()

    // WHEN
    await userEvent.tab()

    // THEN
    expect(screen.getByRole('button', { name: 'Détacher la structure' })).toHaveFocus()
    const boutons = within(screen.getByRole('dialog')).getAllByRole('listitem')
    expect(boutons.map((bouton) => bouton.textContent)).toStrictEqual(['Annuler', 'Détacher la structure'])
    // Le groupe garde l'ordre du DOM : « inline-reverse » afficherait « Annuler » à droite
    expect(boutons[0].parentElement?.classList.contains('fr-btns-group--inline-reverse')).toBe(false)
  })

  it('« Annuler » ferme la modale sans rien détacher (T4)', async () => {
    // GIVEN
    const fermer = vi.fn<() => void>()
    const detacherUneStructureDUnReseauAction = vi.fn<() => Promise<ReadonlyArray<string>>>()
    afficherLaModale({ detacherUneStructureDUnReseauAction, fermer })

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    // THEN
    expect(fermer).toHaveBeenCalledTimes(1)
    expect(detacherUneStructureDUnReseauAction).not.toHaveBeenCalled()
  })

  it.each([
    {
      action: async (): Promise<void> => {
        await userEvent.keyboard('{Escape}')
      },
      intention: 'Échap',
    },
    {
      action: async (): Promise<void> => {
        await userEvent.click(screen.getByRole('button', { name: 'Fermer la fenêtre de confirmation' }))
      },
      intention: 'Fermer',
    },
  ])('« $intention » ferme la modale sans rien détacher (T5)', async ({ action }) => {
    // GIVEN
    const fermer = vi.fn<() => void>()
    const detacherUneStructureDUnReseauAction = vi.fn<() => Promise<ReadonlyArray<string>>>()
    afficherLaModale({ detacherUneStructureDUnReseauAction, fermer })

    // WHEN
    await action()

    // THEN
    expect(fermer).toHaveBeenCalledWith()
    expect(detacherUneStructureDUnReseauAction).not.toHaveBeenCalled()
  })

  it('« Détacher la structure » la retire du réseau (T6)', async () => {
    // GIVEN
    const detacherUneStructureDUnReseauAction = vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValueOnce(['OK'])
    const onTermine = vi.fn<() => void>()
    afficherLaModale({ detacherUneStructureDUnReseauAction, onTermine })

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect(detacherUneStructureDUnReseauAction).toHaveBeenCalledExactlyOnceWith({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })
    expect(onTermine).toHaveBeenCalledExactlyOnceWith({ statut: 'detachee' })
  })

  it('une structure déjà détachée entre-temps est signalée à la liste (T14)', async () => {
    // GIVEN
    const message = 'Cette structure n’est plus rattachée à votre réseau.'
    const onTermine = vi.fn<() => void>()
    afficherLaModale({
      detacherUneStructureDUnReseauAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockResolvedValueOnce([message]),
      onTermine,
    })

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect(onTermine).toHaveBeenCalledExactlyOnceWith({ message, statut: 'refusee' })
  })

  it('en cas d’erreur technique, la modale reste ouverte avec un message (T16)', async () => {
    // GIVEN
    const onTermine = vi.fn<() => void>()
    afficherLaModale({
      detacherUneStructureDUnReseauAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockRejectedValueOnce(new Error('panne')),
      onTermine,
    })

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('Une erreur est survenue, veuillez réessayer.')
    expect(onTermine).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Détacher la structure' }).hasAttribute('disabled')).toBe(false)
  })
})

function afficherLaModale({
  detacherUneStructureDUnReseauAction = vi.fn<() => Promise<ReadonlyArray<string>>>(),
  fermer = vi.fn<() => void>(),
  onTermine = vi.fn<() => void>(),
}: Readonly<{
  detacherUneStructureDUnReseauAction?(): Promise<ReadonlyArray<string>>
  fermer?(): void
  onTermine?(): void
}> = {}): void {
  renderComponent(
    <DetacherUneStructureDuReseau
      fermer={fermer}
      groupementId={21}
      id="modale-detacher"
      isOpen={true}
      onTermine={onTermine}
      structure={{ id: 7, nom: 'Click connect' }}
    />,
    { detacherUneStructureDUnReseauAction, pathname: '/liste-structures' }
  )
}
