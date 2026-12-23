// Stryker disable all
'use client'

import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { createContext, PropsWithChildren, ReactElement, useMemo } from 'react'

import { accepterUnMembreAction } from '@/app/api/actions/accepterUnMembreAction'
import { ajouterUnComiteAction } from '@/app/api/actions/ajouterUnComiteAction'
import { ajouterUneActionAction } from '@/app/api/actions/ajouterUneActionAction'
import { ajouterUneFeuilleDeRouteAction } from '@/app/api/actions/ajouterUneFeuilleDeRouteAction'
import { ajouterUneNoteDeContexteAction } from '@/app/api/actions/ajouterUneNoteDeContexteAction'
import { ajouterUneNoteDeContextualisationAction } from '@/app/api/actions/ajouterUneNoteDeContextualisationAction'
import { ajouterUneNotePriveeAction } from '@/app/api/actions/ajouterUneNotePriveeAction'
import { ajouterUnMembreAction } from '@/app/api/actions/ajouterUnMembreAction'
import { canoniserStructureAction } from '@/app/api/actions/canoniserStructureAction'
import { changerMaRegionAction } from '@/app/api/actions/changerMaRegionAction'
import { changerMaStructureAction } from '@/app/api/actions/changerMaStructureAction'
import { changerMonDepartementAction } from '@/app/api/actions/changerMonDepartementAction'
import { changerMonGroupementAction } from '@/app/api/actions/changerMonGroupementAction'
import { changerMonRoleAction } from '@/app/api/actions/changerMonRoleAction'
import { creerUnGroupementAction } from '@/app/api/actions/creerUnGroupementAction'
import { creerUnLieuInclusionAction } from '@/app/api/actions/creerUnLieuInclusionAction'
import { deciderAppariementLieuAction } from '@/app/api/actions/deciderAppariementLieuAction'
import { definirUnCoPorteurAction } from '@/app/api/actions/definirUnCoPorteurAction'
import { detacherUneStructureDUnReseauAction } from '@/app/api/actions/detacherUneStructureDUnReseauAction'
import { fusionnerStructuresAction } from '@/app/api/actions/fusionnerStructuresAction'
import { inviterUnUtilisateurAction } from '@/app/api/actions/inviterUnUtilisateurAction'
import { modifierAdresseStructureAction } from '@/app/api/actions/modifierAdresseStructureAction'
import { modifierContactReferentStructureAction } from '@/app/api/actions/modifierContactReferentStructureAction'
import { modifierLieuInclusionDescriptionAction } from '@/app/api/actions/modifierLieuInclusionDescriptionAction'
import { modifierLieuInclusionInformationsGeneralesAction } from '@/app/api/actions/modifierLieuInclusionInformationsGeneralesAction'
import { modifierLieuInclusionInformationsPratiquesAction } from '@/app/api/actions/modifierLieuInclusionInformationsPratiquesAction'
import { modifierLieuInclusionServicesModaliteAction } from '@/app/api/actions/modifierLieuInclusionServicesModaliteAction'
import { modifierLieuInclusionServicesTypeAccompagnementAction } from '@/app/api/actions/modifierLieuInclusionServicesTypeAccompagnementAction'
import { modifierLieuInclusionServicesTypePublicAction } from '@/app/api/actions/modifierLieuInclusionServicesTypePublicAction'
import { modifierMesInformationsPersonnellesAction } from '@/app/api/actions/modifierMesInformationsPersonnellesAction'
import { modifierNomStructureAction } from '@/app/api/actions/modifierNomStructureAction'
import { modifierUnComiteAction } from '@/app/api/actions/modifierUnComiteAction'
import { modifierUneActionAction } from '@/app/api/actions/modifierUneActionAction'
import { modifierUneFeuilleDeRouteAction } from '@/app/api/actions/modifierUneFeuilleDeRouteAction'
import { modifierUneNoteDeContexteAction } from '@/app/api/actions/modifierUneNoteDeContexteAction'
import { modifierUneNoteDeContextualisationAction } from '@/app/api/actions/modifierUneNoteDeContextualisationAction'
import { modifierUneNotePriveeAction } from '@/app/api/actions/modifierUneNotePriveeAction'
import { previsualiserAdresseAction } from '@/app/api/actions/previsualiserAdresseAction'
import { rattacherUneStructureAUnReseauAction } from '@/app/api/actions/rattacherUneStructureAUnReseauAction'
import { rechercherAdressesAction } from '@/app/api/actions/rechercherAdressesAction'
import { rechercherDesStructuresARattacherAction } from '@/app/api/actions/rechercherDesStructuresARattacherAction'
import { rechercherLieuxInclusionSimilairesAction } from '@/app/api/actions/rechercherLieuxInclusionSimilairesAction'
import { rechercherUneEntrepriseAction } from '@/app/api/actions/rechercherUneEntrepriseAction'
import { rechercherUneStructureDeRattachementAction } from '@/app/api/actions/rechercherUneStructureDeRattachementAction'
import { reinviterUnUtilisateurAction } from '@/app/api/actions/reinviterUnUtilisateurAction'
import { rejoindreUneGouvernanceAction } from '@/app/api/actions/rejoindreUneGouvernanceAction'
import { retirerUnCoPorteurAction } from '@/app/api/actions/retirerUnCoPorteurAction'
import { supprimerDocumentAction } from '@/app/api/actions/supprimerDocumentAction'
import { supprimerMonCompteAction } from '@/app/api/actions/supprimerMonCompteAction'
import { supprimerUnComiteAction } from '@/app/api/actions/supprimerUnComiteAction'
import { supprimerUneActionAction } from '@/app/api/actions/supprimerUneActionAction'
import { supprimerUneNoteDeContexteAction } from '@/app/api/actions/supprimerUneNoteDeContexteAction'
import { supprimerUneNoteDeContextualisationAction } from '@/app/api/actions/supprimerUneNoteDeContextualisationAction'
import { supprimerUneNotePriveeAction } from '@/app/api/actions/supprimerUneNotePriveeAction'
import { supprimerUnMembreOuCandidatAction } from '@/app/api/actions/supprimerUnMembreOuCandidatAction'
import { supprimerUnUtilisateurAction } from '@/app/api/actions/supprimerUnUtilisateurAction'
import { transfererMembreAction } from '@/app/api/actions/transfererMembreAction'
import { transfererNotionsStructureAction } from '@/app/api/actions/transfererNotionsStructureAction'
import { SessionUtilisateurViewModel } from '@/presenters/sessionUtilisateurPresenter'

export default function ClientContext({
  children,
  groupements,
  roles,
  sessionUtilisateurViewModel,
  utilisateursParPage,
}: Props): ReactElement {
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()

  const clientContextProviderValue = useMemo(
    () => ({
      accepterUnMembreAction,
      ajouterUnComiteAction,
      ajouterUneActionAction,
      ajouterUneFeuilleDeRouteAction,
      ajouterUneNoteDeContexteAction,
      ajouterUneNoteDeContextualisationAction,
      ajouterUneNotePriveeAction,
      ajouterUnMembreAction,
      canoniserStructureAction,
      changerMaRegionAction,
      changerMaStructureAction,
      changerMonDepartementAction,
      changerMonGroupementAction,
      changerMonRoleAction,
      creerUnGroupementAction,
      creerUnLieuInclusionAction,
      deciderAppariementLieuAction,
      definirUnCoPorteurAction,
      detacherUneStructureDUnReseauAction,
      fusionnerStructuresAction,
      groupements,
      inviterUnUtilisateurAction,
      modifierAdresseStructureAction,
      modifierContactReferentStructureAction,
      modifierLieuInclusionDescriptionAction,
      modifierLieuInclusionInformationsGeneralesAction,
      modifierLieuInclusionInformationsPratiquesAction,
      modifierLieuInclusionServicesModaliteAction,
      modifierLieuInclusionServicesTypeAccompagnementAction,
      modifierLieuInclusionServicesTypePublicAction,
      modifierMesInformationsPersonnellesAction,
      modifierNomStructureAction,
      modifierUnComiteAction,
      modifierUneActionAction,
      modifierUneFeuilleDeRouteAction,
      modifierUneNoteDeContexteAction,
      modifierUneNoteDeContextualisationAction,
      modifierUneNotePriveeAction,
      pathname,
      previsualiserAdresseAction,
      rattacherUneStructureAUnReseauAction,
      rechercherAdressesAction,
      rechercherDesStructuresARattacherAction,
      rechercherLieuxInclusionSimilairesAction,
      rechercherUneEntrepriseAction,
      rechercherUneStructureDeRattachementAction,
      reinviterUnUtilisateurAction,
      rejoindreUneGouvernanceAction,
      retirerUnCoPorteurAction,
      roles,
      router,
      searchParams,
      sessionUtilisateurViewModel,
      supprimerDocumentAction,
      supprimerMonCompteAction,
      supprimerUnComiteAction,
      supprimerUneActionAction,
      supprimerUneNoteDeContexteAction,
      supprimerUneNoteDeContextualisationAction,
      supprimerUneNotePriveeAction,
      supprimerUnMembreOuCandidatAction,
      supprimerUnUtilisateurAction,
      transfererMembreAction,
      transfererNotionsStructureAction,
      utilisateursParPage,
    }),
    [groupements, pathname, roles, router, searchParams, sessionUtilisateurViewModel, utilisateursParPage]
  )

  return <clientContext.Provider value={clientContextProviderValue}>{children}</clientContext.Provider>
}

export const clientContext = createContext({} as ClientContextProviderValue)

export type ClientContextProviderValue = Readonly<{
  accepterUnMembreAction: typeof accepterUnMembreAction
  ajouterUnComiteAction: typeof ajouterUnComiteAction
  ajouterUneActionAction: typeof ajouterUneActionAction
  ajouterUneFeuilleDeRouteAction: typeof ajouterUneFeuilleDeRouteAction
  ajouterUneNoteDeContexteAction: typeof ajouterUneNoteDeContexteAction
  ajouterUneNoteDeContextualisationAction: typeof ajouterUneNoteDeContextualisationAction
  ajouterUneNotePriveeAction: typeof ajouterUneNotePriveeAction
  ajouterUnMembreAction: typeof ajouterUnMembreAction
  canoniserStructureAction: typeof canoniserStructureAction
  changerMaRegionAction: typeof changerMaRegionAction
  changerMaStructureAction: typeof changerMaStructureAction
  changerMonDepartementAction: typeof changerMonDepartementAction
  changerMonGroupementAction: typeof changerMonGroupementAction
  changerMonRoleAction: typeof changerMonRoleAction
  creerUnGroupementAction: typeof creerUnGroupementAction
  creerUnLieuInclusionAction: typeof creerUnLieuInclusionAction
  deciderAppariementLieuAction: typeof deciderAppariementLieuAction
  definirUnCoPorteurAction: typeof definirUnCoPorteurAction
  detacherUneStructureDUnReseauAction: typeof detacherUneStructureDUnReseauAction
  fusionnerStructuresAction: typeof fusionnerStructuresAction
  groupements: Groupements
  inviterUnUtilisateurAction: typeof inviterUnUtilisateurAction
  modifierAdresseStructureAction: typeof modifierAdresseStructureAction
  modifierContactReferentStructureAction: typeof modifierContactReferentStructureAction
  modifierLieuInclusionDescriptionAction: typeof modifierLieuInclusionDescriptionAction
  modifierLieuInclusionInformationsGeneralesAction: typeof modifierLieuInclusionInformationsGeneralesAction
  modifierLieuInclusionInformationsPratiquesAction: typeof modifierLieuInclusionInformationsPratiquesAction
  modifierLieuInclusionServicesModaliteAction: typeof modifierLieuInclusionServicesModaliteAction
  modifierLieuInclusionServicesTypeAccompagnementAction: typeof modifierLieuInclusionServicesTypeAccompagnementAction
  modifierLieuInclusionServicesTypePublicAction: typeof modifierLieuInclusionServicesTypePublicAction
  modifierMesInformationsPersonnellesAction: typeof modifierMesInformationsPersonnellesAction
  modifierNomStructureAction: typeof modifierNomStructureAction
  modifierUnComiteAction: typeof modifierUnComiteAction
  modifierUneActionAction: typeof modifierUneActionAction
  modifierUneFeuilleDeRouteAction: typeof modifierUneFeuilleDeRouteAction
  modifierUneNoteDeContexteAction: typeof modifierUneNoteDeContexteAction
  modifierUneNoteDeContextualisationAction: typeof modifierUneNoteDeContextualisationAction
  modifierUneNotePriveeAction: typeof modifierUneNotePriveeAction
  pathname: string
  previsualiserAdresseAction: typeof previsualiserAdresseAction
  rattacherUneStructureAUnReseauAction: typeof rattacherUneStructureAUnReseauAction
  rechercherAdressesAction: typeof rechercherAdressesAction
  rechercherDesStructuresARattacherAction: typeof rechercherDesStructuresARattacherAction
  rechercherLieuxInclusionSimilairesAction: typeof rechercherLieuxInclusionSimilairesAction
  rechercherUneEntrepriseAction: typeof rechercherUneEntrepriseAction
  rechercherUneStructureDeRattachementAction: typeof rechercherUneStructureDeRattachementAction
  reinviterUnUtilisateurAction: typeof reinviterUnUtilisateurAction
  rejoindreUneGouvernanceAction: typeof rejoindreUneGouvernanceAction
  retirerUnCoPorteurAction: typeof retirerUnCoPorteurAction
  roles: ReadonlyArray<string>
  router: AppRouterInstance
  searchParams: URLSearchParams
  sessionUtilisateurViewModel: SessionUtilisateurViewModel
  supprimerDocumentAction: typeof supprimerDocumentAction
  supprimerMonCompteAction: typeof supprimerMonCompteAction
  supprimerUnComiteAction: typeof supprimerUnComiteAction
  supprimerUneActionAction: typeof supprimerUneActionAction
  supprimerUneNoteDeContexteAction: typeof supprimerUneNoteDeContexteAction
  supprimerUneNoteDeContextualisationAction: typeof supprimerUneNoteDeContextualisationAction
  supprimerUneNotePriveeAction: typeof supprimerUneNotePriveeAction
  supprimerUnMembreOuCandidatAction: typeof supprimerUnMembreOuCandidatAction
  supprimerUnUtilisateurAction: typeof supprimerUnUtilisateurAction
  transfererMembreAction: typeof transfererMembreAction
  transfererNotionsStructureAction: typeof transfererNotionsStructureAction
  utilisateursParPage: number
}>
// Groupements que le super admin peut choisir en gestionnaire de groupement ; vide pour les autres utilisateurs.
type Groupements = ReadonlyArray<Readonly<{ id: number; nom: string }>>

type Props = PropsWithChildren<
  Readonly<{
    groupements: Groupements
    roles: ReadonlyArray<string>
    sessionUtilisateurViewModel: SessionUtilisateurViewModel
    utilisateursParPage: number
  }>
>
