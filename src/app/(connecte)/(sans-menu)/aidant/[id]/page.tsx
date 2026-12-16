import { Metadata } from 'next'
import { forbidden } from 'next/navigation'
import { ReactElement } from 'react'

import { peutLireLAidant } from '@/app/api/actions/shared/peutLireLAidant'
import AidantDetails from '@/components/AidantDetails/AidantDetails'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import FilAriane from '@/components/vitrine/FilAriane/FilAriane'
import PrismaAidantDetailsLoader from '@/gateways/AidantDetailsLoader'
import { getSession, getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { presentAidantDetails } from '@/presenters/AidantDetailsPresenter'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

export const metadata: Metadata = {
  title: 'Détails aidants et médiateurs numériques',
}

async function AidantPage({ params }: Props): Promise<ReactElement> {
  const { id } = await params

  if (!(await peutLireLAidant(id))) {
    forbidden()
  }

  // Vérifier si la récupération a échoué
  function isError(data: unknown): data is ErrorViewModel {
    return data !== null && typeof data === 'object' && 'message' in data && 'type' in data
  }

  const aidantResult = await new PrismaAidantDetailsLoader().findById(id)

  function buildFilAriane(dernierLabel: string): ReactElement {
    return (
      <FilAriane
        items={[
          { href: '/tableau-de-bord', label: 'Tableau de bord' },
          { href: '/liste-aidants-mediateurs', label: 'Suivi des aidants et médiateurs' },
          { label: dernierLabel },
        ]}
      />
    )
  }

  if (isError(aidantResult)) {
    return (
      <>
        {buildFilAriane('Détail aidant')}
        <div className="fr-container fr-py-4w">
          <div className="fr-alert fr-alert--error">
            <p>{aidantResult.message}</p>
          </div>
        </div>
      </>
    )
  }

  const session = await getSession()
  let peutModifierInfosPerso = false

  if (session) {
    const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
    const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
    peutModifierInfosPerso = contexte.peutGererAidant(
      aidantResult.structureEmployeuseId,
      aidantResult.codeDepartementEmployeur
    )
  }

  const presentedData = presentAidantDetails(aidantResult, peutModifierInfosPerso)
  return (
    <>
      {buildFilAriane(`${presentedData.header.prenom} ${presentedData.header.nom}`.trim())}
      <AidantDetails data={presentedData} />
    </>
  )
}
type Props = Readonly<{
  params: Promise<
    Readonly<{
      id: string
    }>
  >
}>
export default AidantPage
