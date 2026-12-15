import { CommandHandler, ResultAsync } from '../CommandHandler'

// Un administrateur (#2399) ou le gestionnaire du réseau (#2442) rattache une structure à un grand réseau.
// Une structure appartient à un réseau au plus (DS-ADR-005 de l'entrepôt). Rattachée à un autre réseau,
// elle est refusée : il faut d'abord l'en détacher. Détachée, elle est rattachée de nouveau et sa date
// de détachement est effacée. Le rattachement est marqué « manuel » : l'import ne le modifie jamais.
// Deux gestionnaires peuvent ajouter la même structure en même temps (#2442, RG12) : le contrôle
// « rattachée à aucun réseau » est fait par le repository au moment de l'écriture, et le réseau actif
// n'est relu qu'en cas de refus, pour l'expliquer.
export class RattacherUneStructureAUnReseau implements CommandHandler<Command, RattacherUneStructureFailure> {
  readonly #repository: RattachementReseauRepository

  constructor(repository: RattachementReseauRepository) {
    this.#repository = repository
  }

  async handle(command: Command): ResultAsync<RattacherUneStructureFailure> {
    if ((await this.#repository.typeDuGroupement(command.groupementId)) !== 'grand_reseau') {
      return 'groupementNonReseau'
    }
    if (!(await this.#repository.structureExiste(command.structureId))) {
      return 'structureIntrouvable'
    }

    if (await this.#repository.rattacherSiLibre(command.structureId, command.groupementId)) {
      return 'OK'
    }

    return (await this.#repository.reseauActifDe(command.structureId)) === command.groupementId
      ? 'structureDejaRattachee'
      : 'structureRattacheeAUnAutreReseau'
  }
}

export interface RattachementReseauRepository {
  // Rattache la structure si, au moment de l'écriture, elle n'appartient à aucun réseau : crée le rattachement,
  // ou reprend celui d'une structure détachée (date de détachement effacée). Renvoie false sinon, sans rien écrire.
  rattacherSiLibre(structureId: number, groupementId: number): Promise<boolean>
  reseauActifDe(structureId: number): Promise<number | undefined>
  structureExiste(structureId: number): Promise<boolean>
  typeDuGroupement(groupementId: number): Promise<TypeGroupement | undefined>
}

export type RattacherUneStructureFailure =
  'groupementNonReseau' | 'structureDejaRattachee' | 'structureIntrouvable' | 'structureRattacheeAUnAutreReseau'

export type TypeGroupement = 'grand_reseau' | 'hub'

type Command = Readonly<{
  groupementId: number
  structureId: number
}>
