import { redirect } from 'next/navigation'
import { PropsWithChildren, ReactElement } from 'react'

import prisma from '../../../../../../prisma/prismaClient'
import Dsfr from '@/app/Dsfr'
import GouvernanceProvider from '@/components/shared/GouvernanceContext'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGouvernanceLoader } from '@/gateways/PrismaGouvernanceLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { gouvernancePresenter } from '@/presenters/gouvernancePresenter'
import { RecupererUneGouvernance } from '@/use-cases/queries/RecupererUneGouvernance'
import { etablirSyntheseFinanciereGouvernance } from '@/use-cases/services/EtablirSyntheseFinanciereGouvernance'

export default async function Layout({ children, params }: Props): Promise<ReactElement> {
  const session = await getSession()

  if (!session) {
    redirect('/connexion')
  }
  const codeDepartement = (await params).codeDepartement
  const utilisateurLoader = new PrismaUtilisateurLoader()
  const utilisateur = await utilisateurLoader.findById(await getSessionUtilisateurId())
  // Les gouvernances visibles par un groupement restent à définir (#2372) : aucune d'ici là.
  if (utilisateur.role.type === 'gestionnaire_groupement') {
    redirect('/tableau-de-bord')
  }
  const gouvernanceReadModel = await new RecupererUneGouvernance(
    new PrismaGouvernanceLoader(etablirSyntheseFinanciereGouvernance),
    new PrismaUtilisateurRepository(prisma.utilisateurRecord)
  ).handle({
    codeDepartement,
    uidUtilisateurCourant: utilisateur.uid,
  })
  const gouvernanceViewModel = gouvernancePresenter(gouvernanceReadModel, new Date())

  return (
    <GouvernanceProvider gouvernanceViewModel={gouvernanceViewModel}>
      {children}
      <Dsfr />
    </GouvernanceProvider>
  )
}

type Props = PropsWithChildren<
  Readonly<{
    params: Promise<
      Readonly<{
        codeDepartement: string
      }>
    >
  }>
>
