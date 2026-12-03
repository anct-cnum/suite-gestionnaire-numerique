import { CommandHandler, ResultAsync } from '../CommandHandler'

// Administration des groupements (#2399) : un administrateur rattache une structure à un grand réseau.
// Une structure appartient à un réseau au plus (DS-ADR-005 de l'entrepôt). Rattachée à un autre réseau,
// elle est refusée : il faut d'abord l'en détacher. Détachée, elle est rattachée de nouveau et sa date
// de détachement est effacée. Le rattachement est marqué « manuel » : l'import ne le modifie jamais.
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

    const rattachement = await this.#repository.rattachementDe(command.structureId)
    if (rattachement !== undefined && !rattachement.estDetache) {
      return rattachement.groupementId === command.groupementId
        ? 'structureDejaRattachee'
        : 'structureRattacheeAUnAutreReseau'
    }

    await this.#repository.rattacher(command.structureId, command.groupementId)
    return 'OK'
  }
}

export interface RattachementReseauRepository {
  rattachementDe(structureId: number): Promise<RattachementExistant | undefined>
  // Crée le rattachement, ou reprend celui d'une structure détachée (date de détachement effacée).
  rattacher(structureId: number, groupementId: number): Promise<void>
  structureExiste(structureId: number): Promise<boolean>
  typeDuGroupement(groupementId: number): Promise<TypeGroupement | undefined>
}

export type RattacherUneStructureFailure =
  'groupementNonReseau' | 'structureDejaRattachee' | 'structureIntrouvable' | 'structureRattacheeAUnAutreReseau'

export type RattachementExistant = Readonly<{
  estDetache: boolean
  groupementId: number
}>

export type TypeGroupement = 'grand_reseau' | 'hub'

type Command = Readonly<{
  groupementId: number
  structureId: number
}>
