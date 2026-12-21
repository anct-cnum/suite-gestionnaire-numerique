import { Metadata } from 'next'
import { forbidden, notFound, redirect } from 'next/navigation'
import { ReactElement } from 'react'

import Groupement from '@/components/Groupements/Groupement'
import FilAriane from '@/components/vitrine/FilAriane/FilAriane'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGroupementsLoader } from '@/gateways/PrismaGroupementsLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { groupementPresenter } from '@/presenters/groupementsPresenter'
import { RecupererUnGroupement } from '@/use-cases/queries/RecupererLesGroupements'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: 'Groupement',
}

export default async function GroupementController({ params }: Props): Promise<ReactElement> {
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

  const { id } = await params
  const idGroupement = Number(id)
  if (!Number.isInteger(idGroupement) || idGroupement <= 0) {
    notFound()
  }

  const readModel = await new RecupererUnGroupement(new PrismaGroupementsLoader()).handle({ id: idGroupement })
  // Groupement inconnu, ou hub : seul un grand réseau a une fiche (#2473, RG3).
  if (readModel === undefined) {
    notFound()
  }

  return (
    <>
      <FilAriane
        items={[
          { href: '/tableau-de-bord', label: 'Tableau de bord' },
          { href: '/groupements', label: 'Groupements' },
          { label: readModel.nom },
        ]}
      />
      <Groupement viewModel={groupementPresenter(readModel)} />
    </>
  )
}

type Props = Readonly<{
  params: Promise<Readonly<{ id: string }>>
}>
