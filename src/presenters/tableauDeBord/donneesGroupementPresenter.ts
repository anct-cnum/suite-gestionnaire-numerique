import { accompagnementsMensuelsPresenter } from './accompagnementsMensuelsPresenter'
import { formaterEnNombreFrancais } from '../shared/number'
import { DonneesStructureViewModel } from '@/components/TableauDeBord/DonneesStructure'
import { DonneesStructureReadModel } from '@/use-cases/queries/RecupererDonneesStructure'

// Chiffres clés du groupement (#2371) : le mois le plus récent est mis en avant, et le volet « en tableau »
// reprend les mêmes valeurs (RG9), dont le détail mois par mois.
export function donneesGroupementPresenter(
  readModel: DonneesStructureReadModel,
  maintenant: Date
): DonneesStructureViewModel {
  const repartition = readModel.accompagnementsMensuels.map(({ nombre }, index) => {
    const date = new Date(maintenant.getFullYear(), maintenant.getMonth() - 5 + index, 1)
    return {
      estMoisCourant: index === readModel.accompagnementsMensuels.length - 1,
      mois: `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getFullYear()).slice(2)}`,
      nombre,
    }
  })
  const mois = accompagnementsMensuelsPresenter(repartition)

  return {
    accompagnements: {
      repartition,
      total: formaterEnNombreFrancais(readModel.totalAccompagnements),
    },
    nombreLieux: formaterEnNombreFrancais(readModel.nombreLieux),
    nombreMediateurs: formaterEnNombreFrancais(readModel.nombreMediateurs),
    tableau: [
      ['Lieux d’inclusion numérique', formaterEnNombreFrancais(readModel.nombreLieux)],
      ['Médiateurs et aidants numériques', formaterEnNombreFrancais(readModel.nombreMediateurs)],
      ['Accompagnements des 6 derniers mois', formaterEnNombreFrancais(readModel.totalAccompagnements)],
      ...mois.map((ligne) => [`Accompagnements – ${ligne.libelleComplet}`, ligne.nombreAffiche]),
    ],
  }
}
