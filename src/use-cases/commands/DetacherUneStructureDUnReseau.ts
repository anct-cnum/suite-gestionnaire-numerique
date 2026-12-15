import { CommandHandler, ResultAsync } from '../CommandHandler'
import { TypeGroupement } from './RattacherUneStructureAUnReseau'

// Un administrateur (#2399) ou le gestionnaire du réseau (#2444) détache une structure d'un grand réseau :
// elle sort de son périmètre. Seul le lien est daté ; la ligne est conservée, pour qu'un import ne la
// rattache pas de nouveau (DS-ADR-005 de l'entrepôt), et rien d'autre n'est modifié (#2444, RG6).
// Un hub a un périmètre géographique : il n'a aucune structure à détacher.
export class DetacherUneStructureDUnReseau implements CommandHandler<Command, DetacherUneStructureFailure> {
  readonly #date: Date
  readonly #repository: DetachementReseauRepository

  constructor(repository: DetachementReseauRepository, date: Date) {
    this.#date = date
    this.#repository = repository
  }

  async handle(command: Command): ResultAsync<DetacherUneStructureFailure> {
    if ((await this.#repository.typeDuGroupement(command.groupementId)) !== 'grand_reseau') {
      return 'groupementNonReseau'
    }

    const nombreDeDetachements = await this.#repository.detacher(command.structureId, command.groupementId, this.#date)

    // Aucune ligne : la structure n'est pas rattachée à ce réseau, ou elle en a été détachée entre-temps.
    return nombreDeDetachements === 0 ? 'rattachementIntrouvable' : 'OK'
  }
}

export interface DetachementReseauRepository {
  // Renvoie le nombre de rattachements actifs détachés (0 ou 1).
  detacher(structureId: number, groupementId: number, date: Date): Promise<number>
  typeDuGroupement(groupementId: number): Promise<TypeGroupement | undefined>
}

export type DetacherUneStructureFailure = 'groupementNonReseau' | 'rattachementIntrouvable'

type Command = Readonly<{
  groupementId: number
  structureId: number
}>
