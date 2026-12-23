import { render, RenderResult } from '@testing-library/react'
import { ReactElement } from 'react'
import { ToastContainer } from 'react-toastify'
import { Mock, vi } from 'vitest'

import departements from '../../ressources/departements.json'
import regions from '../../ressources/regions.json'
import { clientContext, ClientContextProviderValue } from '@/components/shared/ClientContext'
import { gouvernanceContext } from '@/components/shared/GouvernanceContext'
import { Roles } from '@/domain/Role'
import { GouvernanceViewModel } from '@/presenters/gouvernancePresenter'
import { RolesAvecStructure } from '@/presenters/mesUtilisateursPresenter'
import { gouvernanceViewModelFactory, sessionUtilisateurViewModelFactory } from '@/presenters/testHelper'

export function matchWithoutMarkup(wording: string) {
  return (_: string, element: Element | null): boolean => element?.textContent === wording
}

export function renderComponent(
  children: ReactElement,
  clientContextProviderValueOverride?: Partial<ClientContextProviderValue>,
  gouvernanceViewModelOverride?: Partial<GouvernanceViewModel>
): RenderResult {
  const clientContextProviderDefaultValue = {
    accepterUnMembreAction: vi.fn(),
    ajouterUnComiteAction: vi.fn(),
    ajouterUneActionAction: vi.fn(),
    ajouterUneFeuilleDeRouteAction: vi.fn(),
    ajouterUneNoteDeContexteAction: vi.fn(),
    ajouterUneNoteDeContextualisationAction: vi.fn(),
    ajouterUneNotePriveeAction: vi.fn(),
    ajouterUnMembreAction: vi.fn(),
    canoniserStructureAction: vi.fn(),
    changerMaRegionAction: vi.fn(),
    changerMaStructureAction: vi.fn(),
    changerMonDepartementAction: vi.fn(),
    changerMonGroupementAction: vi.fn(),
    changerMonRoleAction: vi.fn(),
    creerUnGroupementAction: vi.fn(),
    creerUnLieuInclusionAction: vi.fn(),
    deciderAppariementLieuAction: vi.fn(),
    definirUnCoPorteurAction: vi.fn(),
    detacherUneStructureDUnReseauAction: vi.fn(),
    fusionnerStructuresAction: vi.fn(),
    groupements,
    inviterUnUtilisateurAction: vi.fn(),
    modifierAdresseStructureAction: vi.fn(),
    modifierContactReferentStructureAction: vi.fn(),
    modifierLieuInclusionDescriptionAction: vi.fn(),
    modifierLieuInclusionInformationsGeneralesAction: vi.fn(),
    modifierLieuInclusionInformationsPratiquesAction: vi.fn(),
    modifierLieuInclusionServicesModaliteAction: vi.fn(),
    modifierLieuInclusionServicesTypeAccompagnementAction: vi.fn(),
    modifierLieuInclusionServicesTypePublicAction: vi.fn(),
    modifierMesInformationsPersonnellesAction: vi.fn(),
    modifierNomStructureAction: vi.fn(),
    modifierUnComiteAction: vi.fn(),
    modifierUneActionAction: vi.fn(),
    modifierUneFeuilleDeRouteAction: vi.fn(),
    modifierUneNoteDeContexteAction: vi.fn(),
    modifierUneNoteDeContextualisationAction: vi.fn(),
    modifierUneNotePriveeAction: vi.fn(),
    pathname: '/',
    previsualiserAdresseAction: vi.fn(),
    rattacherUneStructureAUnReseauAction: vi.fn(),
    rechercherAdressesAction: vi.fn(),
    rechercherDesStructuresARattacherAction: vi.fn(),
    rechercherLieuxInclusionSimilairesAction: vi.fn(),
    rechercherUneEntrepriseAction: vi.fn(),
    rechercherUneStructureDeRattachementAction: vi.fn(),
    reinviterUnUtilisateurAction: vi.fn(),
    rejoindreUneGouvernanceAction: vi.fn(),
    retirerUnCoPorteurAction: vi.fn(),
    roles: Roles,
    router: {
      back: vi.fn(),
      bfcacheId: '',
      forward: vi.fn(),
      prefetch: vi.fn(),
      push: vi.fn(),
      refresh: vi.fn(),
      replace: vi.fn(),
    },
    searchParams: new URLSearchParams(),
    sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory(),
    supprimerDocumentAction: vi.fn(),
    supprimerMonCompteAction: vi.fn(),
    supprimerUnComiteAction: vi.fn(),
    supprimerUneActionAction: vi.fn(),
    supprimerUneNoteDeContexteAction: vi.fn(),
    supprimerUneNoteDeContextualisationAction: vi.fn(),
    supprimerUneNotePriveeAction: vi.fn(),
    supprimerUnMembreOuCandidatAction: vi.fn(),
    supprimerUnUtilisateurAction: vi.fn(),
    transfererMembreAction: vi.fn(),
    transfererNotionsStructureAction: vi.fn(),
    utilisateursParPage: 10,
  }

  const gouvernanceViewModelDefaultValue: GouvernanceViewModel = gouvernanceViewModelFactory()

  return render(
    <clientContext.Provider
      value={{
        ...clientContextProviderDefaultValue,
        ...clientContextProviderValueOverride,
      }}
    >
      <gouvernanceContext.Provider
        value={{
          gouvernanceViewModel: {
            ...gouvernanceViewModelDefaultValue,
            ...gouvernanceViewModelOverride,
          },
        }}
      >
        <ToastContainer aria-label="Notifications" />
        {children}
      </gouvernanceContext.Provider>
    </clientContext.Provider>
  )
}

export async function structuresFetch(): Promise<Response> {
  return Promise.resolve({
    async json() {
      return Promise.resolve([
        { commune: '', isFne: false, isMembre: false, nom: 'ABC FORMATION', uid: '5001' },
        {
          commune: 'PARIS 18',
          isFne: true,
          isMembre: false,
          nom: 'AGIRabcd Délégation des Pyrénées Orientales',
          uid: '1154',
        },
        { commune: 'GRASSE', isFne: false, isMembre: false, nom: 'TETRIS', uid: '14' },
      ])
    },
    ok: true,
  } as Response)
}

// Un hub et un grand réseau ; dans l'application, la liste vient de l'entrepot (main.groupement).
const groupements = [
  { id: 1, nom: 'Hinaura' },
  { id: 21, nom: 'La Poste' },
]

export const rolesAvecStructure: RolesAvecStructure = {
  'Gestionnaire département': {
    label: 'Département',
    options: departements.map((departement) => ({ label: departement.nom, value: departement.code })),
    placeholder: 'Nom du département',
  },
  'Gestionnaire groupement': {
    label: 'Groupement',
    options: groupements.map((groupement) => ({ label: groupement.nom, value: `${groupement.id}` })),
    placeholder: 'Nom du groupement',
  },
  'Gestionnaire région': {
    label: 'Région',
    options: regions.map((region) => ({ label: region.nom, value: region.code })),
    placeholder: 'Nom de la région',
  },
  'Gestionnaire structure': {
    label: 'Structure',
    options: [],
    placeholder: 'Nom de la structure',
  },
}

export function stubbedConceal() {
  return (): { modal: { conceal: Mock } } => ({
    modal: {
      conceal: vi.fn(),
    },
  })
}

export function stubbedServerAction(result: ReadonlyArray<string>): Mock<() => Promise<ReadonlyArray<string>>> {
  return vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(result)
}

// Server action qui lève une exception (panne technique, déjà signalée à Sentry côté serveur)
export function serverActionEnPanne(): Mock<() => Promise<never>> {
  return vi.fn<() => Promise<never>>().mockRejectedValueOnce(new Error('panne technique'))
}

// Le mock global de vitest.setup.ts n'est pas constructible : à appeler avant d'afficher un composant
// qui fait « new ResizeObserver() » (ex. le cadre défilant du tableau des membres de la gouvernance)
export function simulerResizeObserver(): void {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect = vi.fn<() => void>()
      observe = vi.fn<() => void>()
      unobserve = vi.fn<() => void>()
    }
  )
}
