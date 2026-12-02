import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ReactElement } from 'react'

import prisma from '../../../../../../prisma/prismaClient'
import {
  departementsCoportesParLeDemandeur,
  estLieuDeLaStructureDuDemandeur,
  estLieuDuPerimetreDuGroupement,
} from '@/app/api/actions/shared/verifierDroitsLieu'
import LieuxInclusionDetails from '@/components/LieuInclusionDetails/LieuInclusionDetails'
import FilAriane from '@/components/vitrine/FilAriane/FilAriane'
import { LieuInclusion } from '@/domain/LieuInclusion'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaRecupererLieuDetailsLoader } from '@/gateways/PrismaRecupererLieuDetailsLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { lieuDetailsPresenter } from '@/presenters/LieuDetailsPresenter'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: "Détails du lieu d'inclusion ",
}

async function LieuPage({ params, searchParams }: Props): Promise<ReactElement> {
  const { id } = await params
  const { dejaEnregistre } = await searchParams

  const loader = new PrismaRecupererLieuDetailsLoader()
  const lieuDetailsReadModel = await loader.recuperer(id)

  if ('type' in lieuDetailsReadModel) {
    notFound()
  }

  // Récupérer l'utilisateur connecté
  const utilisateurId = await getSessionUtilisateurId()
  const utilisateurRepository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)
  const utilisateur = await utilisateurRepository.get(utilisateurId)

  // Calculer si l'utilisateur peut modifier ce lieu, Coop compris (#2105).
  const peutModifier = LieuInclusion.peutEtreModifiePar(
    utilisateur,
    {
      codeDepartement: lieuDetailsReadModel.codeDepartement,
      codeRegion: lieuDetailsReadModel.codeRegion,
      estDansLePerimetreDuGroupement: await estLieuDuPerimetreDuGroupement(utilisateur, Number(id)),
      estDeLaStructureDuDemandeur: await estLieuDeLaStructureDuDemandeur(utilisateur, Number(id)),
    },
    await departementsCoportesParLeDemandeur(utilisateur)
  )

  // Gestion des lieux : administrateurs, ou bêta-testeurs pour les autres rôles (#1951).
  const contexte = await resoudreContexte(
    await new PrismaUtilisateurLoader().findById(utilisateurId),
    new PrismaMembreLoader()
  )
  const peutModifierInformationsGenerales = peutModifier && contexte.peutGererLesLieux()

  const presentedData = lieuDetailsPresenter(
    lieuDetailsReadModel,
    peutModifier,
    peutModifierInformationsGenerales,
    new Date()
  )

  return (
    <>
      <FilAriane
        items={[
          { href: '/tableau-de-bord', label: 'Tableau de bord' },
          { href: '/liste-lieux-inclusion', label: 'Suivi des lieux' },
          { label: presentedData.header.nom },
        ]}
      />
      <LieuxInclusionDetails
        data={presentedData}
        dejaEnregistre={dejaEnregistre === '1'}
        lieuId={id}
        peutSupprimer={peutModifier && contexte.peutGererLesLieux() && !lieuDetailsReadModel.estArchive}
      />
    </>
  )
}

type Props = Readonly<{
  params: Promise<
    Readonly<{
      id: string
    }>
  >
  searchParams: Promise<
    Readonly<{
      dejaEnregistre?: string
    }>
  >
}>

export default LieuPage
