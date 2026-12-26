// eslint-disable-next-line import/no-restricted-paths
import { EntrepriseViewModel } from '@/components/shared/Membre/EntrepriseType'
import { EntrepriseReadModel } from '@/use-cases/queries/RechercherUneEntreprise'

export function entreprisePresenter(readModel: EntrepriseReadModel): EntrepriseViewModel {
  return {
    activitePrincipale: readModel.activitePrincipale ?? NON_RENSEIGNE,
    activitePrincipaleLibelle: readModel.activitePrincipaleLibelle ?? libelleParDefaut(readModel.activitePrincipale),
    adresse: readModel.adresse,
    categorieJuridiqueCode: readModel.categorieJuridiqueCode,
    categorieJuridiqueLibelle: readModel.categorieJuridiqueLibelle ?? `Code ${readModel.categorieJuridiqueCode}`,
    codeInsee: readModel.codeInsee,
    codePostal: readModel.codePostal,
    commune: readModel.commune,
    denomination: readModel.denomination,
    identifiant: readModel.identifiant,
    nomVoie: readModel.nomVoie,
    numeroVoie: readModel.numeroVoie,
  }
}

const NON_RENSEIGNE = '—'

function libelleParDefaut(codeNaf: null | string): string {
  return codeNaf === null ? NON_RENSEIGNE : `Code NAF ${codeNaf}`
}
