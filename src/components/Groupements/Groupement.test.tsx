import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import Groupement from './Groupement'
import { renderComponent } from '../testHelper'
import { GroupementViewModel } from '@/presenters/groupementsPresenter'

describe('fiche d’un groupement', () => {
  it('un hub affiche son territoire, sans rattachement possible', () => {
    // WHEN
    renderComponent(<Groupement viewModel={viewModelFactory({ estReseau: false, nom: 'Hinaura', type: 'Hub' })} />)

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Hinaura' })).toBeInTheDocument()
    expect(screen.getByText('Auvergne-Rhône-Alpes')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rattacher' })).not.toBeInTheDocument()
  })

  it('un réseau liste ses structures rattachées et détachées', () => {
    // WHEN
    renderComponent(<Groupement viewModel={viewModelFactory()} />)

    // THEN
    const rattachees = screen.getByRole('table', { name: 'Structures rattachées' })
    expect(within(rattachees).getByRole('link', { name: 'Bureau de Lyon' })).toHaveAttribute('href', '/structure/1')
    expect(within(rattachees).getByRole('cell', { name: 'Import' })).toBeInTheDocument()
    const detachees = screen.getByRole('table', { name: 'Structures détachées' })
    expect(within(detachees).getByRole('cell', { name: '01/01/1970' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rattacher' })).toBeDisabled()
  })

  it('quand je détache une structure alors l’action est appelée et la page rafraîchie', async () => {
    // GIVEN
    const detacherUneStructureDUnReseauAction = vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValueOnce(['OK'])
    const refresh = vi.fn<() => void>()
    renderComponent(<Groupement viewModel={viewModelFactory()} />, {
      detacherUneStructureDUnReseauAction,
      pathname: '/groupements/21',
      router: {
        back: vi.fn<() => void>(),
        bfcacheId: '',
        forward: vi.fn<() => void>(),
        prefetch: vi.fn<() => void>(),
        push: vi.fn<() => void>(),
        refresh,
        replace: vi.fn<() => void>(),
      },
    })

    // WHEN
    fireEvent.click(screen.getByRole('button', { name: 'Détacher' }))

    // THEN
    expect(detacherUneStructureDUnReseauAction).toHaveBeenCalledWith({
      groupementId: 21,
      path: '/groupements/21',
      structureId: 1,
    })
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledWith()
    })
  })

  it('quand je rattache de nouveau une structure détachée et que c’est refusé alors l’erreur s’affiche', async () => {
    // GIVEN
    const rattacherUneStructureAUnReseauAction = vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValueOnce(['Structure introuvable'])
    renderComponent(<Groupement viewModel={viewModelFactory()} />, {
      pathname: '/groupements/21',
      rattacherUneStructureAUnReseauAction,
    })

    // WHEN
    fireEvent.click(screen.getByRole('button', { name: 'Rattacher de nouveau' }))

    // THEN
    expect(rattacherUneStructureAUnReseauAction).toHaveBeenCalledWith({
      groupementId: 21,
      path: '/groupements/21',
      structureId: 2,
    })
    const messageErreur = await screen.findByText('Structure introuvable', { exact: false })
    expect(messageErreur).toBeInTheDocument()
  })
})

function viewModelFactory(override?: Partial<GroupementViewModel>): GroupementViewModel {
  return {
    estReseau: true,
    id: 21,
    nom: 'La Poste',
    structuresDetachees: [
      {
        detacheeLe: '01/01/1970',
        id: 2,
        lien: '/structure/2',
        localisation: '',
        nom: 'Bureau fermé',
        origine: 'Ajout manuel',
        siret: '-',
      },
    ],
    structuresRattachees: [
      {
        detacheeLe: '',
        id: 1,
        lien: '/structure/1',
        localisation: 'Lyon (69)',
        nom: 'Bureau de Lyon',
        origine: 'Import',
        siret: '35600000000048',
      },
    ],
    territoire: 'Auvergne-Rhône-Alpes',
    type: 'Grand réseau',
    ...override,
  }
}
