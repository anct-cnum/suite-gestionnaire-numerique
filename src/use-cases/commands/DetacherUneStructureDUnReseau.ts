import { CommandHandler, ResultAsync } from '../CommandHandler'

// Administration des groupements (#2399) : détacher une structure d'un grand réseau la sort de son
// périmètre. La ligne est conservée et datée, pour qu'un import ne la rattache pas de nouveau
// (DS-ADR-005 de l'entrepôt).
export class DetacherUneStructureDUnReseau implements CommandHandler<Command, DetacherUneStructureFailure> {
  readonly #date: Date
  readonly #repository: DetachementReseauRepository

  constructor(repository: DetachementReseauRepository, date: Date) {
    this.#date = date
    this.#repository = repository
  }

  async handle(command: Command): ResultAsync<DetacherUneStructureFailure> {
    const nombreDeDetachements = await this.#repository.detacher(command.structureId, command.groupementId, this.#date)

    // Aucune ligne : la structure n'est pas rattachée à ce réseau, ou elle en est déjà détachée.
    return nombreDeDetachements === 0 ? 'rattachementIntrouvable' : 'OK'
  }
}

export interface DetachementReseauRepository {
  // Renvoie le nombre de rattachements actifs détachés (0 ou 1).
  detacher(structureId: number, groupementId: number, date: Date): Promise<number>
}

export type DetacherUneStructureFailure = 'rattachementIntrouvable'

type Command = Readonly<{
  groupementId: number
  structureId: number
}>
