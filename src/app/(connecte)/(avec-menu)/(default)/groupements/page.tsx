import { Metadata } from 'next'
import { forbidden, redirect } from 'next/navigation'
import { ReactElement } from 'react'

import Groupements from '@/components/Groupements/Groupements'
import FilAriane from '@/components/vitrine/FilAriane/FilAriane'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGroupementsLoader } from '@/gateways/PrismaGroupementsLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { groupementsPresenter } from '@/presenters/groupementsPresenter'
import { RecupererLesGroupements } from '@/use-cases/queries/RecupererLesGroupements'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: 'Groupements',
}

export default async function GroupementsController(): Promise<ReactElement> {
  const session = await getSession()
  if (!session) {
    redirect('/connexion')
  }

  const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
  const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
  // Administration des groupements réservée aux administrateurs (#2399).
  if (!contexte.aCesRoles('administrateur_dispositif')) {
    forbidden()
  }

  const readModel = await new RecupererLesGroupements(new PrismaGroupementsLoader()).handle()

  return (
    <>
      <FilAriane items={[{ href: '/tableau-de-bord', label: 'Tableau de bord' }, { label: 'Groupements' }]} />
      <Groupements viewModel={groupementsPresenter(readModel)} />
    </>
  )
}
