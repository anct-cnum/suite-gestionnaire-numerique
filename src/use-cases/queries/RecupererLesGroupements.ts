import { TypeGroupement } from '../commands/RattacherUneStructureAUnReseau'
import { QueryHandler } from '../QueryHandler'

// Administration des groupements (#2399, #2464) : liste paginée des hubs et grands réseaux de l'entrepôt.
export class RecupererLesGroupements implements QueryHandler<CriteresDeRecherche, GroupementsReadModel> {
  readonly #loader: GroupementsLoader

  constructor(loader: GroupementsLoader) {
    this.#loader = loader
  }

  async handle(criteres: CriteresDeRecherche): Promise<GroupementsReadModel> {
    return this.#loader.groupements(criteres)
  }
}

// Fiche d'un grand réseau ; undefined s'il n'existe pas ou si c'est un hub, qui n'a pas de fiche (#2473, RG3).
export class RecupererUnGroupement implements QueryHandler<Query, GroupementReadModel | undefined> {
  readonly #loader: GroupementsLoader

  constructor(loader: GroupementsLoader) {
    this.#loader = loader
  }

  async handle(query: Query): Promise<GroupementReadModel | undefined> {
    const groupement = await this.#loader.groupement(query.id)
    return groupement?.type === 'grand_reseau' ? groupement : undefined
  }
}

// Tous les groupements, y compris ceux créés depuis la page Groupements, pour les listes déroulantes (choix du
// groupement d'un super admin, invitation d'un gestionnaire de groupement).
export class ListerLesGroupements implements QueryHandler<ListeQuery, ListeDesGroupementsReadModel> {
  readonly #loader: ListeDesGroupementsLoader

  constructor(loader: ListeDesGroupementsLoader) {
    this.#loader = loader
  }

  async handle(): Promise<ListeDesGroupementsReadModel> {
    return this.#loader.listeDesGroupements()
  }
}

export interface ListeDesGroupementsLoader {
  listeDesGroupements(): Promise<ListeDesGroupementsReadModel>
}

// Triés par nom.
export type ListeDesGroupementsReadModel = ReadonlyArray<
  Readonly<{
    id: number
    nom: string
  }>
>

export interface GroupementsLoader {
  groupement(id: number): Promise<GroupementReadModel | undefined>
  groupements(criteres: CriteresDeRecherche): Promise<GroupementsReadModel>
}

export type CriteresDeRecherche = Readonly<{
  limite: number
  // Commence à 0.
  page: number
  // Sur le nom, sans tenir compte des majuscules ni des accents ; vide : tous les groupements.
  recherche: string
}>

export type GroupementsReadModel = Readonly<{
  groupements: ReadonlyArray<GroupementDeLaListeReadModel>
  // Les cartes de synthèse comptent tous les groupements, quelle que soit la recherche.
  nombreDeGrandsReseaux: number
  nombreDeHubs: number
  // Groupements trouvés par la recherche, toutes pages confondues.
  total: number
}>

export type GroupementDeLaListeReadModel = Readonly<{
  id: number
  nom: string
  // Utilisateurs (non supprimés) gestionnaires de ce groupement.
  nombreDeGestionnaires: number
  // Périmètre : structures rattachées d'un grand réseau, structures du territoire d'un hub.
  nombreDeStructures: number
  structureDeRattachement: null | StructureDeRattachementReadModel
  // Régions (par nom) et départements (par code) d'un hub ; vides pour un grand réseau.
  territoire: Readonly<{
    departements: ReadonlyArray<DepartementReadModel>
    regions: ReadonlyArray<string>
  }>
  type: TypeGroupement
}>

export type DepartementReadModel = Readonly<{
  code: string
  nom: string
}>

export type StructureDeRattachementReadModel = Readonly<{
  nom: null | string
  siret: null | string
}>

export type GroupementResumeReadModel = Readonly<{
  id: number
  nom: string
  // Structures rattachées et non détachées (grand réseau ; toujours 0 pour un hub).
  nombreDeStructures: number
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

type ListeQuery = Readonly<Record<string, never>>
