import { ReactElement } from 'react'

import { isErrorReadModel } from '@/components/shared/ErrorHandler'
import DonneesStructure, { DonneesStructureViewModel } from '@/components/TableauDeBord/DonneesStructure'
import FinancementsStructure from '@/components/TableauDeBord/FinancementsStructure'
import PointsVigilance from '@/components/TableauDeBord/PointsVigilance'
import { PrismaStructuresEmployeusesCoopLoader } from '@/gateways/PrismaStructuresEmployeusesCoopLoader'
import { PrismaDonneesGroupementLoader } from '@/gateways/tableauDeBord/PrismaDonneesGroupementLoader'
import { PrismaEnveloppesConseillerNumeriqueLoader } from '@/gateways/tableauDeBord/PrismaEnveloppesConseillerNumeriqueLoader'
import { PrismaFinancementsStructureLoader } from '@/gateways/tableauDeBord/PrismaFinancementsStructureLoader'
import { PrismaPointsVigilanceLieuxLoader } from '@/gateways/tableauDeBord/PrismaPointsVigilanceLieuxLoader'
import { formatMontantEnMillions } from '@/presenters/shared/number'
import { donneesGroupementPresenter } from '@/presenters/tableauDeBord/donneesGroupementPresenter'
import { financementsStructurePresenter } from '@/presenters/tableauDeBord/financementsStructurePresenter'
import { pointsVigilanceLieuxPresenter } from '@/presenters/tableauDeBord/pointsVigilanceLieuxPresenter'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Blocs du tableau de bord de l'espace groupement (#2371) : les composants des autres tableaux de bord,
// calculés sur le périmètre du groupement (RG13).
export async function BlocVigilanceGroupement({ scopeFiltre, type }: Props): Promise<ReactElement> {
  const readModel = await new PrismaPointsVigilanceLieuxLoader().get(scopeFiltre, new Date())
  if (isErrorReadModel(readModel)) {
    return <></>
  }
  return (
    <PointsVigilance
      messageSiVide={`Aucun point de vigilance sur les lieux de votre ${type}.`}
      viewModel={pointsVigilanceLieuxPresenter(readModel)}
    />
  )
}

export async function BlocDonneesGroupement({ scopeFiltre, type }: Props): Promise<ReactElement> {
  const maintenant = new Date()
  const readModel = await new PrismaDonneesGroupementLoader().get(scopeFiltre, maintenant)
  // Même tableau de bord pour un hub et un grand réseau (maquettes côte à côte, #2371) : seuls les périmètres
  // derrière les chiffres diffèrent.
  const libelles = {
    perimetre: `dans les structures du ${type}`,
    totalAccompagnements: `Total cumulé des structures du ${type}`,
  }
  if (isErrorReadModel(readModel)) {
    return <DonneesStructure libelles={libelles} viewModel={viewModelVide} />
  }
  return <DonneesStructure libelles={libelles} viewModel={donneesGroupementPresenter(readModel, maintenant)} />
}

export async function BlocFinancementsGroupement({ idGroupement, type }: PropsFinancements): Promise<ReactElement> {
  // Structures du groupement, hub compris (vue de référence de l'entrepôt) : RG10 #2371.
  const ids = (await new PrismaStructuresEmployeusesCoopLoader().recupererIdsDuReseau(idGroupement)).map(Number)
  const [financements, enveloppesConum] = await Promise.all([
    new PrismaFinancementsStructureLoader().getPourStructures(ids),
    new PrismaEnveloppesConseillerNumeriqueLoader().getParStructures(ids),
  ])
  const viewModel = financementsStructurePresenter(financements, enveloppesConum.enveloppes, formatMontantEnMillions)

  return (
    <FinancementsStructure
      libelles={{
        afficherNombre: true,
        aucunFinancement: `Aucun financement engagé pour les structures de votre ${type}.`,
        sousTitre: `Chiffres clés des financements des structures du ${type}`,
      }}
      viewModel={viewModel}
    />
  )
}

const viewModelVide: DonneesStructureViewModel = {
  accompagnements: { repartition: [], total: '-' },
  nombreLieux: '-',
  nombreMediateurs: '-',
}

type TypeGroupement = 'hub' | 'réseau'

type Props = Readonly<{
  scopeFiltre: ScopeFiltre
  type: TypeGroupement
}>

type PropsFinancements = Readonly<{
  idGroupement: number
  type: TypeGroupement
}>
