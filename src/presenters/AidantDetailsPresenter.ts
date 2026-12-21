// eslint-disable-next-line import/no-restricted-paths
import { AidantDetailsData } from '@/components/AidantDetails/AidantDetails'
import { AidantDetailsReadModel } from '@/use-cases/queries/RecupererAidantDetails'

export function presentAidantDetails(
  readModel: AidantDetailsReadModel,
  peutModifierInfosPerso: boolean
): AidantDetailsData {
  return {
    header: {
      modificationAutheur: '-',
      modificationDate: '-',
      nom: readModel.nom,
      prenom: readModel.prenom,
      tags: readModel.tags,
    },
    informationsPersonnelles: {
      aidantId: readModel.id,
      emails: readModel.emails,
      nom: readModel.nom,
      peutModifier: peutModifierInfosPerso,
      prenom: readModel.prenom,
      telephone: readModel.telephone || undefined,
    },
    lieuxActivite: readModel.lieuxActivite.map((lieu) => ({
      adresse: lieu.adresse,
      idCoopCarto: lieu.idCoopCarto,
      nom: lieu.nom,
    })),
    // Sans emploi en cours (ancien aidant), aucune structure employeuse.
    structuresEmployeuses:
      readModel.structureEmployeuseId === null
        ? []
        : [
            {
              adresse: readModel.structureEmployeuse.adresse,
              contacts: readModel.structureEmployeuse.contacts,
              departement: readModel.structureEmployeuse.departement || undefined,
              nom: readModel.structureEmployeuse.nom,
              region: readModel.structureEmployeuse.region || undefined,
              siret: readModel.structureEmployeuse.siret || undefined,
              type: readModel.structureEmployeuse.type,
            },
          ],
  }
}
