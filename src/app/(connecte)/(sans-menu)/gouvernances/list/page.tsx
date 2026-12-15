import { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ReactElement } from 'react'

import GouvernancesList from '@/components/Gouvernances/GouvernancesList'
import FilAriane from '@/components/vitrine/FilAriane/FilAriane'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { gouvernancePresenter } from '@/presenters/gouvernancesPresenter'
import { RecupererGouvernancesInfos } from '@/use-cases/queries/RecupererGouvernancesInfos'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: 'Gouvernances',
}

export default async function GouvernancesController(): Promise<ReactElement> {
  const session = await getSession()
  if (!session) {
    redirect('/connexion')
  }

  const utilisateurLoader = new PrismaUtilisateurLoader()
  const utilisateur = await utilisateurLoader.findById(await getSessionUtilisateurId())

  if (utilisateur.role.type === 'gestionnaire_groupement') {
    return gouvernancesDuGroupement(utilisateur.structureId)
  }

  const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
  const codesDepartements = contexte.codesDepartements()

  if (!contexte.estNational() && codesDepartements.length === 0) {
    redirect('/')
  }

  const gouvernancesReadModel = await new RecupererGouvernancesInfos().handle(
    contexte.estNational() ? undefined : { codesDepartements }
  )
  const gouvernancesViewModel = gouvernancePresenter(gouvernancesReadModel)

  return (
    <>
      <FilAriane items={[{ href: '/tableau-de-bord', label: 'Tableau de bord' }, { label: 'Gouvernances' }]} />
      <GouvernancesList
        details={gouvernancesViewModel.details}
        peutExporterLesContactsDesMembres={utilisateur.role.doesItBelongToGroupeAdmin}
      />
    </>
  )
}

// Espace groupement (#2372, RG14) : seule compte la structure de rattachement de l'utilisateur. Les gouvernances
// qu'elle co-porte sont listées, sans être consultables tant que l'espace est en lecture seule.
async function gouvernancesDuGroupement(structureId: null | number): Promise<ReactElement> {
  const codesCoportes =
    structureId === null
      ? []
      : (await new PrismaMembreLoader().getToutesAppartenancesParStructureId(structureId))
          .filter((appartenance) => appartenance.estCoporteur)
          .map((appartenance) => appartenance.codeDepartement)

  const filAriane = (
    <FilAriane items={[{ href: '/tableau-de-bord', label: 'Tableau de bord' }, { label: 'Gouvernances' }]} />
  )

  if (codesCoportes.length === 0) {
    return (
      <>
        {filAriane}
        <h1 className="color-blue-france fr-mt-5w">Gouvernances</h1>
        <p>
          {structureId === null
            ? 'Vous n’avez pas de structure principale associée : vous n’êtes lié à aucune gouvernance.'
            : 'Votre structure principale n’est co-porteuse d’aucune gouvernance.'}
        </p>
      </>
    )
  }

  const gouvernancesViewModel = gouvernancePresenter(
    await new RecupererGouvernancesInfos().handle({ codesDepartements: codesCoportes })
  )

  return (
    <>
      {filAriane}
      <GouvernancesList
        consultables={false}
        details={gouvernancesViewModel.details}
        peutExporterLesContactsDesMembres={false}
      />
    </>
  )
}
