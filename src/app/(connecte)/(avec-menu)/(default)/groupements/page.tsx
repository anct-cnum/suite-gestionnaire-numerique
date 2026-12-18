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
import config from '@/use-cases/config.json'
import { RecupererLesGroupements } from '@/use-cases/queries/RecupererLesGroupements'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: 'Groupements',
}

export default async function GroupementsController({ searchParams }: Props): Promise<ReactElement> {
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

  const { page, recherche } = await searchParams
  const numeroDePage = Number(page)
  const readModel = await new RecupererLesGroupements(new PrismaGroupementsLoader()).handle({
    limite: config.utilisateursParPage,
    // Page de l'URL à partir de 1 ; une valeur invalide ramène à la première page.
    page: Number.isInteger(numeroDePage) && numeroDePage > 0 ? numeroDePage - 1 : 0,
    recherche: recherche?.trim() ?? '',
  })

  return (
    <>
      <FilAriane items={[{ href: '/tableau-de-bord', label: 'Tableau de bord' }, { label: 'Groupements' }]} />
      <Groupements viewModel={groupementsPresenter(readModel, config.utilisateursParPage)} />
    </>
  )
}

type Props = Readonly<{
  searchParams: Promise<Readonly<{ page?: string; recherche?: string }>>
}>
