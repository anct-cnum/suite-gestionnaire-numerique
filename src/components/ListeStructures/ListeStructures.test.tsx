import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactElement, useEffect, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ListeStructures from './ListeStructures'
import { ClientContextProviderValue } from '../shared/ClientContext'
import * as notification from '../shared/Notification/Notification'
import { renderComponent } from '../testHelper'
import { ListeStructuresViewModel, StructureListeViewModel } from '@/presenters/listeStructuresPresenter'
import { StructuresARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

const mockPush = vi.hoisted(() => vi.fn<(url: string) => void>())
const mockRefresh = vi.hoisted(() => vi.fn<() => void>())

// eslint-disable-next-line vitest/prefer-import-in-mock
vi.mock('next/navigation', () => ({
  usePathname: vi.fn<() => string>().mockReturnValue('/liste-structures'),
  useRouter: vi.fn<() => object>().mockReturnValue({
    back: vi.fn<() => void>(),
    bfcacheId: '',
    forward: vi.fn<() => void>(),
    prefetch: vi.fn<() => void>(),
    push: mockPush,
    refresh: mockRefresh,
    replace: vi.fn<() => void>(),
  }),
  useSearchParams: vi.fn<() => URLSearchParams>().mockReturnValue(new URLSearchParams()),
}))

describe('liste structures', () => {
  it('affiche les indicateurs, la recherche et le tableau des structures', () => {
    // WHEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams()}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel()}
      />
    )

    // THEN
    const indicateurs = screen.getByRole('region', { name: 'Indicateurs des structures' })
    expect(indicateurs.textContent).toContain('Structures habilitées Aidants Connect')
    expect(indicateurs.textContent).toContain('Structures avec convention conseiller numérique')
    expect(indicateurs.textContent).toContain('Sur 25 structures')

    expect(screen.getByRole('searchbox', { name: 'Rechercher une structure' })).toBeDefined()

    const lignes = within(screen.getByRole('table')).getAllByRole('row')
    expect(lignes).toHaveLength(2)
    const cellules = within(lignes[1]).getAllByRole('cell')
    expect(cellules[0].textContent).toBe('Emmaüs ConnectAssociation loi 1901')
    expect(cellules[1].textContent).toContain('69002 LYON')
    expect(cellules[1].textContent).toContain('3 BIS AVENUE CHARLES DE GAULLE')
    const lienSiret = within(cellules[2]).getByRole('link')
    expect(lienSiret.getAttribute('href')).toBe(
      'https://annuaire-entreprises.data.gouv.fr/etablissement/41816609600069'
    )
    expect(lienSiret.getAttribute('target')).toBe('_blank')
    expect(cellules[3].textContent).toBe('2')
    expect(cellules[4].textContent).toContain('Convention en cours')
    expect(cellules[5].textContent).toContain('Habilitée')
    const lienFiche = within(cellules[6]).getByRole('link', { name: 'Voir la structure Emmaüs Connect' })
    expect(lienFiche.getAttribute('href')).toBe('/structure/12')
  })

  it("copie l'adresse dans le presse-papiers via le bouton copier", async () => {
    // GIVEN
    const user = userEvent.setup()
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams()}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel()}
      />
    )

    // WHEN
    await user.click(screen.getByRole('button', { name: "Copier l'adresse 3 BIS AVENUE CHARLES DE GAULLE 69002 LYON" }))

    // THEN
    await expect(navigator.clipboard.readText()).resolves.toBe('3 BIS AVENUE CHARLES DE GAULLE 69002 LYON')
  })

  it('affiche un état vide quand aucune structure ne correspond', () => {
    // WHEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams()}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel({ structures: [] })}
      />
    )

    // THEN
    expect(screen.getByText('Aucune structure ne correspond à votre recherche.')).toBeDefined()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('affiche les filtres actifs et permet de les retirer', async () => {
    // GIVEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams('codeDepartement=69&labellisation=aidants-connect')}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel()}
      />
    )

    // WHEN
    expect(screen.getByRole('button', { name: 'Retirer le filtre Aidants Connect' })).toBeDefined()
    await userEvent.click(screen.getByRole('button', { name: 'Retirer le filtre Rhône (69)' }))

    // THEN
    expect(mockPush).toHaveBeenCalledWith('/liste-structures?labellisation=aidants-connect')
  })

  it('la recherche navigue avec le paramètre recherche en remettant la page à 1', async () => {
    // GIVEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams('page=3')}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel()}
      />
    )

    // WHEN
    await userEvent.type(screen.getByRole('searchbox', { name: 'Rechercher une structure' }), 'emmaüs')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

    // THEN
    expect(mockPush).toHaveBeenCalledWith(`/liste-structures?recherche=${encodeURIComponent('emmaüs')}`)
  })

  it('le drawer de filtres propose le filtre géographique en scope national', async () => {
    // GIVEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams()}
        utilisateurRole="Administrateur dispositif"
        viewModel={viewModel()}
      />
    )

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Filtrer' }))

    // THEN
    expect(screen.getByText('Filtrer les structures')).toBeDefined()
    expect(screen.getByText('Par zone géographique')).toBeDefined()
    expect(screen.getByText('Par Labellisation / Habilitation')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Afficher les structures' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Réinitialiser' })).toBeDefined()
  })

  it('hors scope national, le drawer indique le territoire restreint sans filtre géographique', async () => {
    // GIVEN
    renderComponent(
      <ListeStructures
        estScopeNational={false}
        libelleTerritoireRestreint="Rhône (69)"
        searchParams={new URLSearchParams()}
        utilisateurRole="Gestionnaire département"
        viewModel={viewModel()}
      />
    )

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Filtrer' }))

    // THEN
    expect(screen.getByText('Recherche limitée à votre département : Rhône (69)')).toBeDefined()
    expect(screen.queryByText('Par zone géographique')).toBeNull()
  })

  it('pour un gestionnaire région, le drawer propose le filtre géographique malgré le scope restreint', async () => {
    // GIVEN
    renderComponent(
      <ListeStructures
        estScopeNational={false}
        libelleTerritoireRestreint="Rhône (69)"
        searchParams={new URLSearchParams()}
        utilisateurRole="Gestionnaire région"
        viewModel={viewModel()}
      />
    )

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Filtrer' }))

    // THEN
    expect(screen.getByText('Par zone géographique')).toBeDefined()
    expect(screen.queryByText('Recherche limitée à votre département : Rhône (69)')).toBeNull()
  })

  it("affiche le message d'erreur quand le view model est en erreur", () => {
    // WHEN
    renderComponent(
      <ListeStructures
        estScopeNational={true}
        libelleTerritoireRestreint=""
        searchParams={new URLSearchParams()}
        utilisateurRole="Administrateur dispositif"
        viewModel={{ message: 'Impossible de récupérer la liste des structures', type: 'error' }}
      />
    )

    // THEN
    expect(screen.getByText('Impossible de récupérer la liste des structures')).toBeDefined()
  })
})

describe('liste des structures d’un grand réseau (#2442, #2444)', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockPush.mockClear()
    mockRefresh.mockReset()
  })

  it('s’intitule « Structures de mon réseau » et propose d’ajouter une structure et de détacher chacune (T1)', () => {
    // WHEN
    afficherLeReseau(viewModel({ structures: [structure(), structure({ id: 13, nom: 'Click connect' })] }))

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Structures de mon réseau' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Ajouter une structure' }).getAttribute('aria-controls')).toBe(
      'drawer-ajouter-structure-reseau'
    )
    const lignes = within(screen.getByRole('table')).getAllByRole('row').slice(1)
    const actions = within(lignes[1]).getAllByRole('cell').at(-1)
    expect(actions).toBeDefined()
    const boutons = within(actions as HTMLElement).getAllByRole('button')
    expect(boutons.map((bouton) => bouton.getAttribute('aria-label') ?? bouton.textContent)).toStrictEqual([
      'Détacher Click connect',
    ])
    expect(within(actions as HTMLElement).getByRole('link', { name: 'Voir la structure Click connect' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Détacher Emmaüs Connect' })).toBeDefined()
  })

  it('hors grand réseau, ni ajout ni détachement (T2 de #2444, T19 de #2442)', () => {
    // WHEN
    renderComponent(
      <ListeStructures
        estScopeNational={false}
        libelleTerritoireRestreint="Cher (18)"
        searchParams={new URLSearchParams()}
        utilisateurRole="Gestionnaire groupement"
        viewModel={viewModel()}
      />
    )

    // THEN
    expect(screen.getByRole('heading', { level: 1, name: 'Structures' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Ajouter une structure' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Détacher/u })).toBeNull()
  })

  it('un réseau sans structure l’indique et garde le bouton d’ajout (RG9, T13)', () => {
    // WHEN
    afficherLeReseau(viewModel({ structures: [], total: 0 }))

    // THEN
    expect(screen.getByText('Aucune structure dans votre réseau.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Ajouter une structure' })).toBeDefined()
  })

  it('« Détacher » ouvre la confirmation de la structure de la ligne (T3)', async () => {
    // GIVEN
    afficherLeReseau(viewModel({ structures: [structure(), structure({ id: 13, nom: 'Click connect' })] }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Click connect' }))

    // THEN
    const modale = screen.getByRole('dialog', { name: 'Détacher cette structure de votre réseau ?' })
    expect(modale.hasAttribute('open')).toBe(true)
    expect(within(modale).getByText(/^Click connect sera retirée de votre groupement/u)).toBeDefined()
  })

  it('une structure détachée est annoncée et la liste rafraîchie (T6)', async () => {
    // GIVEN
    vi.spyOn(notification, 'Notification').mockImplementationOnce(() => undefined)
    const detacherUneStructureDUnReseauAction = vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValueOnce(['OK'])
    afficherLeReseau(viewModel({ structures: [structure(), structure({ id: 13, nom: 'Click connect' })] }), {
      detacherUneStructureDUnReseauAction,
    })
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Click connect' }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect(detacherUneStructureDUnReseauAction).toHaveBeenCalledExactlyOnceWith({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 13,
    })
    expect(notification.Notification).toHaveBeenCalledExactlyOnceWith('success', {
      description: 'a été retirée de votre réseau.',
      title: 'Click connect ',
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog', { name: 'Détacher cette structure de votre réseau ?' })).toBeNull()
  })

  it('la seule structure d’une page détachée, la page précédente s’affiche (RG8, T12)', async () => {
    // GIVEN
    vi.spyOn(notification, 'Notification').mockImplementationOnce(() => undefined)
    afficherLeReseau(
      viewModel({ displayPagination: true, page: 3, structures: [structure()], total: 21 }),
      {
        detacherUneStructureDUnReseauAction: vi
          .fn<() => Promise<ReadonlyArray<string>>>()
          .mockResolvedValueOnce(['OK']),
      },
      new URLSearchParams('page=3&recherche=emma')
    )
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Emmaüs Connect' }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect(mockPush).toHaveBeenCalledExactlyOnceWith('/liste-structures?page=2&recherche=emma')
  })

  it('une structure déjà détachée par un autre gestionnaire : message et liste rafraîchie (RG10, T14)', async () => {
    // GIVEN
    vi.spyOn(notification, 'Notification').mockImplementationOnce(() => undefined)
    afficherLeReseau(viewModel(), {
      detacherUneStructureDUnReseauAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockResolvedValueOnce(['Cette structure n’est plus rattachée à votre réseau.']),
    })
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Emmaüs Connect' }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    expect(notification.Notification).toHaveBeenCalledExactlyOnceWith('error', {
      description: 'Cette structure n’est plus rattachée à votre réseau.',
      title: 'Erreur : ',
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })

  it('après le retrait, le focus va sur le bouton « Détacher » de la ligne suivante, sinon sur le titre (T17)', async () => {
    // GIVEN
    vi.spyOn(notification, 'Notification').mockImplementation(() => undefined)
    const clickConnect = structure({ id: 13, nom: 'Click connect' })
    renderComponent(
      <ListeRafraichie
        vues={[
          viewModel({ structures: [structure(), clickConnect] }),
          viewModel({ structures: [clickConnect] }),
          viewModel({ structures: [], total: 0 }),
        ]}
      />,
      {
        detacherUneStructureDUnReseauAction: vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValue(['OK']),
        pathname: '/liste-structures',
      }
    )

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Emmaüs Connect' }))
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Détacher Click connect' })).toHaveFocus()
    })

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Détacher Click connect' }))
    await userEvent.click(screen.getByRole('button', { name: 'Détacher la structure' }))

    // THEN
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: 'Structures de mon réseau' })).toHaveFocus()
    })
  })

  it.each([
    { intention: 'affichée d’emblée pour le réseau', page: listeDuReseau(viewModel()) },
    { intention: 'qui reçoit le réseau après son affichage (changement de rôle)', page: <ReseauRecuApresAffichage /> },
  ])('à l’ouverture du drawer d’ajout, le focus va dans le champ de recherche : page $intention', async ({ page }) => {
    // GIVEN
    renderComponent(page, { pathname: '/liste-structures' })
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une structure' }))
    const drawer = screen.getByRole('dialog', { hidden: true, name: 'Ajouter une structure au réseau' })

    // WHEN
    // Le DSFR ouvre le drawer, place le focus sur son premier élément (Fermer) puis émet « dsfr.disclose »
    screen.getByRole('button', { hidden: true, name: 'Fermer la fenêtre d’ajout de structure' }).focus()
    fireEvent(drawer, new Event('dsfr.disclose'))

    // THEN
    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Structure' })).toHaveFocus()
    })
  })

  it('la touche Échap dans le champ de recherche ferme le drawer et rend le focus au bouton qui l’a ouvert', async () => {
    // GIVEN
    const conceal = vi.fn<(withhold?: boolean, preventFocus?: boolean) => void>()
    vi.stubGlobal('dsfr', () => ({ modal: { conceal } }))
    afficherLeReseau(viewModel())
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une structure' }))
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'cl')

    // WHEN
    await userEvent.keyboard('{Escape}')

    // THEN
    expect(conceal).toHaveBeenCalledExactlyOnceWith(false, false)
  })

  it('une structure ajoutée est annoncée et la liste rafraîchie (T11)', async () => {
    // GIVEN
    vi.stubGlobal('dsfr', () => ({ modal: { conceal: vi.fn<() => void>() } }))
    vi.spyOn(notification, 'Notification').mockImplementationOnce(() => undefined)
    afficherLeReseau(viewModel(), {
      rattacherUneStructureAUnReseauAction: vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(['OK']),
      rechercherDesStructuresARattacherAction: vi.fn<() => Promise<StructuresARattacherViewModel>>().mockResolvedValue({
        annonce: '1 structure trouvée',
        structures: [
          {
            adresse: 'Non renseigné',
            contactReferent: null,
            estSelectionnable: true,
            id: 7,
            identifiant: null,
            localisation: '',
            mention: null,
            nom: 'Click connect',
            typologie: 'Non renseigné',
          },
        ],
      }),
    })
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une structure' }))
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'click')
    await userEvent.click(await screen.findByRole('option', { name: /Click connect/u }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter au réseau' }))

    // THEN
    expect(notification.Notification).toHaveBeenCalledExactlyOnceWith('success', {
      description: 'a été ajoutée à votre réseau.',
      title: 'Click connect ',
    })
    expect(mockRefresh).toHaveBeenCalledTimes(1)
  })
})

// Super administrateur qui prend le rôle de gestionnaire d'un réseau depuis la page : elle reste affichée et reçoit
// le réseau au rafraîchissement suivant.
function ReseauRecuApresAffichage(): ReactElement {
  const [reseau, setReseau] = useState<Readonly<{ groupementId: number }>>()
  useEffect(() => {
    setReseau({ groupementId: 21 })
  }, [])
  return (
    <ListeStructures
      estScopeNational={false}
      libelleTerritoireRestreint=""
      reseau={reseau}
      searchParams={new URLSearchParams()}
      utilisateurRole="Gestionnaire groupement"
      viewModel={viewModel()}
    />
  )
}

// Simule le rafraîchissement de la page par le serveur : chaque router.refresh() affiche la vue suivante.
function ListeRafraichie({ vues }: Readonly<{ vues: ReadonlyArray<ListeStructuresViewModel> }>): ReactElement {
  const [rafraichissements, setRafraichissements] = useState(0)
  useEffect(() => {
    mockRefresh.mockImplementation(() => {
      setRafraichissements((nombre) => nombre + 1)
    })
  }, [])
  return listeDuReseau(vues[Math.min(rafraichissements, vues.length - 1)])
}

function listeDuReseau(
  viewModelDuReseau: ListeStructuresViewModel,
  searchParams = new URLSearchParams()
): ReactElement {
  return (
    <ListeStructures
      estScopeNational={false}
      libelleTerritoireRestreint=""
      reseau={{ groupementId: 21 }}
      searchParams={searchParams}
      utilisateurRole="Gestionnaire groupement"
      viewModel={viewModelDuReseau}
    />
  )
}

function afficherLeReseau(
  viewModelDuReseau: ListeStructuresViewModel,
  actions: Partial<ClientContextProviderValue> = {},
  searchParams = new URLSearchParams()
): void {
  renderComponent(listeDuReseau(viewModelDuReseau, searchParams), {
    pathname: '/liste-structures',
    ...actions,
  })
}

function structure(override?: Partial<StructureListeViewModel>): StructureListeViewModel {
  return {
    adresseComplete: '3 BIS AVENUE CHARLES DE GAULLE',
    codePostalCommune: '69002 LYON',
    conventionConseillerNumerique: 'en-cours',
    estHabiliteeAidantsConnect: true,
    estLabelliseeConseillerNumerique: true,
    estMembreFne: false,
    id: 12,
    lienAnnuaireEntreprises: 'https://annuaire-entreprises.data.gouv.fr/etablissement/41816609600069',
    lienFiche: '/structure/12',
    nom: 'Emmaüs Connect',
    nombreRessourcesHumaines: 2,
    siret: '41816609600069',
    typologie: 'Association loi 1901',
    ...override,
  }
}

function viewModel(override?: Partial<ListeStructuresViewModel>): ListeStructuresViewModel {
  return {
    displayPagination: false,
    limite: 10,
    page: 1,
    structures: [structure()],
    total: 1,
    totalAvecConventionConseillerNumerique: 3,
    totalHabiliteesAidantsConnect: 8,
    totalLabelliseesConseillerNumerique: 5,
    totalPages: 1,
    totalStructures: 25,
    ...override,
  }
}
