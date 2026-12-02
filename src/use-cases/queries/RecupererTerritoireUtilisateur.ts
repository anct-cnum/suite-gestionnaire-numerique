import { UnUtilisateurReadModel } from './shared/UnUtilisateurReadModel'

export class RecupererTerritoireUtilisateur {
  readonly #loader: TerritoireDepartementsLoader

  constructor(loader: TerritoireDepartementsLoader) {
    this.#loader = loader
  }

  async handle(utilisateur: UnUtilisateurReadModel): Promise<TerritoireReadModel> {
    if (utilisateur.role.type === 'administrateur_dispositif') {
      return { codes: ['France'], type: 'france' }
    }

    if (utilisateur.role.type === 'gestionnaire_departement') {
      return {
        codes: utilisateur.departementCode === null ? [] : [utilisateur.departementCode],
        type: 'departement',
      }
    }

    if (utilisateur.role.type === 'gestionnaire_region') {
      return {
        codes: utilisateur.regionCode === null ? [] : [utilisateur.regionCode],
        type: 'region',
      }
    }

    if (utilisateur.role.type === 'gestionnaire_structure') {
      if (utilisateur.structureId === null) {
        return { codes: [], type: 'departement' }
      }
      const code = await this.#loader.getDepartementCodeByStructureId(utilisateur.structureId)
      return {
        codes: code === null ? [] : [code],
        type: 'departement',
      }
    }
    // Un hub couvre un ou plusieurs départements ; un grand réseau n'a pas de territoire.
    const codes =
      utilisateur.groupementId === null
        ? []
        : await this.#loader.getDepartementsByGroupementId(utilisateur.groupementId)
    return { codes, type: 'departement' }
  }
}

export interface TerritoireDepartementsLoader {
  getDepartementCodeByStructureId(structureId: number): Promise<null | string>
  getDepartementsByGroupementId(groupementId: number): Promise<ReadonlyArray<string>>
}

export type TerritoireReadModel = Readonly<{
  codes: ReadonlyArray<string>
  type: 'departement' | 'france' | 'region'
}>
