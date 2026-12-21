import { screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import Groupements from './Groupements'
import * as notification from '../shared/Notification/Notification'
import { renderComponent } from '../testHelper'
import { GroupementsViewModel } from '@/presenters/groupementsPresenter'

describe('liste des groupements', () => {
  it('affiche les cartes de synthèse, la recherche et un tableau des groupements', () => {
    // WHEN
    afficherLaListe()

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Groupements' })).toBeInTheDocument()
    const cartes = screen.getByRole('list', { name: 'Synthèse des groupements' })
    const [grandsReseaux, hubs] = within(cartes).getAllByRole('listitem')
    expect(grandsReseaux.textContent).toBe('17Grands réseauxSur 31 groupements')
    expect(hubs.textContent).toBe('14HubsSur 31 groupements')
    expect(screen.getByRole('searchbox', { name: 'Rechercher un groupement' })).toBeInTheDocument()
    const enTetes = screen.getAllByRole('columnheader')
    expect(enTetes.map((enTete) => enTete.textContent)).toStrictEqual([
      'Groupement',
      'Structure de rattachement',
      'Périmètre',
      'Structures rattachées',
      'Gestionnaires',
      'Actions',
    ])
  })

  it('affiche pour un grand réseau son type, sa structure de rattachement, ses structures et ses gestionnaires', () => {
    // WHEN
    afficherLaListe()

    // THEN
    const lignes = screen.getAllByRole('row')
    expect(lignes).toHaveLength(3)
    const [groupement, structure, perimetre, structures, gestionnaires] = within(lignes[1]).getAllByRole('cell')
    expect(groupement.textContent).toBe('La PosteGrand réseau')
    expect(structure.textContent).toBe('La Poste · SiègeSIRET 35600000000048')
    expect(perimetre.textContent).toBe('')
    expect(within(structures).getByRole('link', { name: '480' })).toHaveAttribute('href', '/groupements/21')
    expect(gestionnaires.textContent).toBe('2')
  })

  it('le bouton œil ouvre la fiche d’un grand réseau', () => {
    // WHEN
    afficherLaListe()

    // THEN
    const lien = screen.getByRole('link', { name: 'Voir le groupement La Poste' })
    expect(lien).toHaveAttribute('href', '/groupements/21')
    expect(lien).toHaveAttribute('title', 'Voir le groupement La Poste')
  })

  it('un hub affiche son périmètre, sans œil ni lien vers une fiche (#2473, RG1 et RG3)', () => {
    // WHEN
    afficherLaListe()

    // THEN
    const [groupement, structure, perimetre, structures, gestionnaires, actions] = within(
      screen.getAllByRole('row')[2]
    ).getAllByRole('cell')
    expect(groupement.textContent).toBe('Hub du SudHub')
    expect(structure.textContent).toBe('Non renseignéeÀ compléter')
    expect(perimetre.textContent).toBe('Bretagne, 13 · Bouches-du-Rhône')
    expect(structures.textContent).toBe('126')
    expect(within(structures).queryByRole('link')).not.toBeInTheDocument()
    expect(gestionnaires.textContent).toBe('0')
    expect(actions.textContent).toBe('')
    expect(screen.queryByRole('link', { name: 'Voir le groupement Hub du Sud' })).not.toBeInTheDocument()
  })

  it('quand je recherche un groupement, la liste repart de la première page avec ma recherche', async () => {
    // GIVEN
    const push = vi.fn<(url: string) => void>()
    afficherLaListe({}, { push, searchParams: new URLSearchParams('page=2') })

    // WHEN
    await userEvent.type(screen.getByRole('searchbox', { name: 'Rechercher un groupement' }), ' croix ')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

    // THEN
    expect(push).toHaveBeenCalledWith('/groupements?recherche=croix')
  })

  it('quand je vide la recherche, la liste affiche de nouveau tous les groupements', async () => {
    // GIVEN
    const push = vi.fn<(url: string) => void>()
    afficherLaListe({}, { push, searchParams: new URLSearchParams('recherche=croix') })
    const champ = screen.getByRole('searchbox', { name: 'Rechercher un groupement' })
    expect(champ).toHaveValue('croix')

    // WHEN
    await userEvent.clear(champ)
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

    // THEN
    expect(push).toHaveBeenCalledWith('/groupements')
  })

  it('quand la recherche ne trouve rien, un message le dit à la place du tableau', () => {
    // WHEN
    afficherLaListe({ groupements: [], total: 0 })

    // THEN
    expect(screen.getByText('Aucun groupement ne correspond à votre recherche.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it.each([
    { afficherLaPagination: true, intention: 'affiche' },
    { afficherLaPagination: false, intention: 'n’affiche pas' },
  ])('$intention la pagination selon le nombre de groupements trouvés', ({ afficherLaPagination }) => {
    // WHEN
    afficherLaListe({ afficherLaPagination, total: 31 })

    // THEN
    expect(screen.queryAllByRole('navigation', { name: 'Pagination' })).toHaveLength(afficherLaPagination ? 1 : 0)
  })

  it('« Créer un groupement » ouvre le drawer de création (#2464, lot 2)', async () => {
    // GIVEN
    afficherLaListe()
    expect(screen.queryByRole('dialog', { name: 'Créer un groupement' })).not.toBeInTheDocument()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer un groupement' }))

    // THEN
    const drawer = screen.getByRole('dialog', { name: 'Créer un groupement' })
    expect(within(drawer).getByRole('button', { name: 'Créer le groupement' })).toBeDisabled()
  })

  it('après la création, le drawer se ferme, la création est annoncée et la liste rafraîchie (#2464, RG12)', async () => {
    // GIVEN
    const conceal = vi.fn<(withhold?: boolean, preventFocus?: boolean) => void>()
    vi.stubGlobal('dsfr', () => ({ modal: { conceal } }))
    const notifier = vi.spyOn(notification, 'Notification').mockImplementationOnce(() => undefined)
    const refresh = vi.fn<() => void>()
    afficherLaListe(
      {},
      { creerUnGroupementAction: vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(['OK']), refresh }
    )
    await userEvent.click(screen.getByRole('button', { name: 'Créer un groupement' }))
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'Familles rurales')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect(conceal).toHaveBeenCalledExactlyOnceWith(false, false)
    expect(screen.queryByRole('dialog', { name: 'Créer un groupement' })).not.toBeInTheDocument()
    expect(notifier).toHaveBeenCalledExactlyOnceWith('success', {
      description: 'a été créé.',
      title: 'Familles rurales ',
    })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('chaque ouverture du drawer repart d’un formulaire vide', async () => {
    // GIVEN
    afficherLaListe()
    await userEvent.click(screen.getByRole('button', { name: 'Créer un groupement' }))
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'Familles rurales')
    await userEvent.click(screen.getByRole('button', { name: 'Fermer la fenêtre de création de groupement' }))
    expect(screen.queryByRole('dialog', { name: 'Créer un groupement' })).not.toBeInTheDocument()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer un groupement' }))

    // THEN
    expect(screen.getByRole('textbox', { name: /Nom du groupement/u })).toHaveValue('')
  })
})

function afficherLaListe(
  override: Partial<GroupementsViewModel> = {},
  contexte: Readonly<{
    creerUnGroupementAction?(): Promise<ReadonlyArray<string>>
    push?(url: string): void
    refresh?(): void
    searchParams?: URLSearchParams
  }> = {}
): void {
  renderComponent(
    <Groupements territoires={{ departements: [], regions: [] }} viewModel={{ ...viewModel, ...override }} />,
    {
      creerUnGroupementAction: contexte.creerUnGroupementAction ?? vi.fn<() => Promise<ReadonlyArray<string>>>(),
      pathname: '/groupements',
      router: {
        back: vi.fn<() => void>(),
        bfcacheId: '',
        forward: vi.fn<() => void>(),
        prefetch: vi.fn<() => void>(),
        push: contexte.push ?? vi.fn<() => void>(),
        refresh: contexte.refresh ?? vi.fn<() => void>(),
        replace: vi.fn<() => void>(),
      },
      searchParams: contexte.searchParams ?? new URLSearchParams(),
    }
  )
}

const viewModel: GroupementsViewModel = {
  afficherLaPagination: false,
  groupements: [
    {
      id: 21,
      lien: '/groupements/21',
      nom: 'La Poste',
      nombreDeGestionnaires: '2',
      nombreDeStructures: '480',
      perimetre: '',
      structureDeRattachement: { identifiant: 'SIRET 35600000000048', nom: 'La Poste · Siège' },
      type: 'Grand réseau',
    },
    {
      id: 24,
      lien: null,
      nom: 'Hub du Sud',
      nombreDeGestionnaires: '0',
      nombreDeStructures: '126',
      perimetre: 'Bretagne, 13 · Bouches-du-Rhône',
      structureDeRattachement: { identifiant: 'À compléter', nom: 'Non renseignée' },
      type: 'Hub',
    },
  ],
  synthese: { grandsReseaux: '17', hubs: '14', surLeTotal: 'Sur 31 groupements' },
  total: 2,
}
