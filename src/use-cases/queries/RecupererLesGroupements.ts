import { TypeGroupement } from '../commands/RattacherUneStructureAUnReseau'
import { QueryHandler } from '../QueryHandler'

// Administration des groupements (#2399) : liste des hubs et grands réseaux de l'entrepôt.
export class RecupererLesGroupements implements QueryHandler<Record<string, never>, GroupementsReadModel> {
  readonly #loader: GroupementsLoader

  constructor(loader: GroupementsLoader) {
    this.#loader = loader
  }

  async handle(): Promise<GroupementsReadModel> {
    return this.#loader.groupements()
  }
}

// Fiche d'un groupement ; undefined s'il n'existe pas.
export class RecupererUnGroupement implements QueryHandler<Query, GroupementReadModel | undefined> {
  readonly #loader: GroupementsLoader

  constructor(loader: GroupementsLoader) {
    this.#loader = loader
  }

  async handle(query: Query): Promise<GroupementReadModel | undefined> {
    return this.#loader.groupement(query.id)
  }
}

export interface GroupementsLoader {
  groupement(id: number): Promise<GroupementReadModel | undefined>
  groupements(): Promise<GroupementsReadModel>
}

export type GroupementsReadModel = ReadonlyArray<GroupementResumeReadModel>

export type GroupementResumeReadModel = Readonly<{
  id: number
  nom: string
  // Structures rattachées et non détachées (grand réseau ; toujours 0 pour un hub).
  nombreDeStructures: number
  // Régions et départements du hub, par ordre alphabétique (vide pour un grand réseau).
  territoire: ReadonlyArray<string>
  type: TypeGroupement
}>

export type GroupementReadModel = GroupementResumeReadModel &
  Readonly<{
    // Rattachements du réseau, détachés compris, triés par nom de structure.
    structures: ReadonlyArray<StructureDuReseauReadModel>
  }>

export type StructureDuReseauReadModel = Readonly<{
  commune: null | string
  departement: null | string
  detacheLe: Date | null
  id: number
  nom: string
  origine: 'import' | 'manuel'
  siret: null | string
}>

type Query = Readonly<{
  id: number
}>
