import { redirect } from 'next/navigation'
import { PropsWithChildren, ReactElement, Suspense } from 'react'
import { ToastContainer } from 'react-toastify'

import ClientContext from '@/components/shared/ClientContext'
import DateProvider from '@/components/shared/DateProvider'
import SpinnerSimple from '@/components/shared/Spinner/SpinnerSimple'
import BandeauAnnonce from '@/components/transverse/BandeauAnnonce/BandeauAnnonce'
import EnTete from '@/components/transverse/EnTete/EnTete'
import LienEvitement from '@/components/transverse/LienEvitement/LienEvitement'
import PiedDePage from '@/components/transverse/PiedDePage/PiedDePage'
import { Roles } from '@/domain/Role'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGroupementsLoader } from '@/gateways/PrismaGroupementsLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { createSessionUtilisateurPresenter } from '@/presenters/sessionUtilisateurPresenter'
import config from '@/use-cases/config.json'
import { ListerLesGroupements } from '@/use-cases/queries/RecupererLesGroupements'
import { RecupererTerritoireUtilisateur } from '@/use-cases/queries/RecupererTerritoireUtilisateur'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'

export default async function Layout({ children }: Readonly<PropsWithChildren>): Promise<ReactElement> {
  const session = await getSession()

  if (!session) {
    redirect('/connexion')
  }
  let utilisateurReadModel: UnUtilisateurReadModel
  try {
    const utilisateurLoader = new PrismaUtilisateurLoader()
    utilisateurReadModel = await utilisateurLoader.findById(await getSessionUtilisateurId())
  } catch {
    redirect('/api/auth/signout?callbackUrl=/connexion')
  }

  const territoireUseCase = new RecupererTerritoireUtilisateur(new PrismaMembreLoader())
  const territoire = await territoireUseCase.handle(utilisateurReadModel)

  const sessionUtilisateurViewModel = createSessionUtilisateurPresenter(utilisateurReadModel, territoire)

  // Seul un super admin en gestionnaire de groupement choisit son groupement : la liste n'est lue que pour lui.
  const choisitSonGroupement =
    sessionUtilisateurViewModel.peutChangerDeRole && sessionUtilisateurViewModel.role.type === 'gestionnaire_groupement'
  const groupements = choisitSonGroupement ? await new ListerLesGroupements(new PrismaGroupementsLoader()).handle() : []

  return (
    <DateProvider>
      <ClientContext
        groupements={groupements}
        roles={Roles}
        sessionUtilisateurViewModel={sessionUtilisateurViewModel}
        utilisateursParPage={config.utilisateursParPage}
      >
        <LienEvitement />
        <ToastContainer aria-label="Notifications" style={{ width: '30rem' }} />
        <EnTete />
        <BandeauAnnonce />
        <main className="fr-container--fluid fr-mx-5w" id="content">
          <Suspense fallback={<SpinnerSimple text="Chargement..." />}>{children}</Suspense>
        </main>
        <PiedDePage />
      </ClientContext>
    </DateProvider>
  )
}
