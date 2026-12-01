import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import MenuUtilisateur from '../MenuUtilisateur'
import { renderComponent } from '@/components/testHelper'
import { sessionUtilisateurViewModelFactory } from '@/presenters/testHelper'

describe('sélecteur de groupement', () => {
  it('un super admin bêta-testeur peut prendre le rôle gestionnaire groupement', async () => {
    // GIVEN
    afficher({ isBetaTesteur: true })

    // WHEN
    await userEvent.click(screen.getByRole('combobox', { name: 'Rôle' }))

    // THEN
    const option = await screen.findByRole('option', { name: 'Gestionnaire groupement' })
    expect(option).toBeInTheDocument()
  })

  it('un super admin hors bêta ne peut pas prendre le rôle gestionnaire groupement', async () => {
    // GIVEN
    afficher({ isBetaTesteur: false })

    // WHEN
    await userEvent.click(screen.getByRole('combobox', { name: 'Rôle' }))

    // THEN
    const option = await screen.findByRole('option', { name: 'Gestionnaire région' })
    expect(option).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Gestionnaire groupement' })).not.toBeInTheDocument()
  })

  it('quand je choisis un groupement alors il devient le mien', async () => {
    // GIVEN
    const changerMonGroupementAction = vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(['OK'])
    const refresh = vi.fn<() => void>()
    afficher(
      { groupementId: 20, isBetaTesteur: true, role: { ...role, type: 'gestionnaire_groupement' } },
      { changerMonGroupementAction, pathname: '/liste-structures', router: { refresh } }
    )

    // WHEN
    await userEvent.click(screen.getByRole('combobox', { name: 'Groupement' }))
    await userEvent.click(await screen.findByRole('option', { name: 'La Poste' }))

    // THEN
    expect(changerMonGroupementAction).toHaveBeenCalledWith({ nouvelIdGroupement: 21, path: '/liste-structures' })
    expect(refresh).toHaveBeenCalledWith()
  })
})

const { role } = sessionUtilisateurViewModelFactory()

function afficher(
  session: Parameters<typeof sessionUtilisateurViewModelFactory>[0],
  contexte: Record<string, unknown> = {}
): void {
  renderComponent(<MenuUtilisateur ariaControlsId="menu" />, {
    ...contexte,
    sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory(session),
  })
}
