import { QueryHandler } from '../QueryHandler'

const LONGUEUR_MINIMALE = 3
const NOMBRE_MAXIMAL_DE_RESULTATS = 10

// Espace groupement (#2442) : le gestionnaire d'un grand réseau recherche, parmi les structures inscrites dans MIN,
// celle qu'il veut ajouter à son réseau (nom, SIRET/RIDET ou commune). Une structure appartient à un seul réseau
// (#2371) : celles déjà dans son réseau ou dans un autre sont signalées, sans dire lequel (RG5, RG6).
// Sans groupement (structure de rattachement d'un groupement à créer, #2464 RG9), la structure n'entre pas dans un
// réseau : toutes sont libres.
export class RechercherLesStructuresARattacher implements QueryHandler<Query, StructuresARattacherReadModel> {
  readonly #loader: StructuresARattacherLoader

  constructor(loader: StructuresARattacherLoader) {
    this.#loader = loader
  }

  async handle({ groupementId, terme }: Query): Promise<StructuresARattacherReadModel> {
    const termeNettoye = terme.trim()
    if (termeNettoye.length < LONGUEUR_MINIMALE) {
      return { aDAutresResultats: false, structures: [] }
    }

    // Un résultat de plus que ceux montrés : il suffit à savoir s'il faut inviter à préciser la recherche (RG4).
    const trouvees = await this.#loader.rechercher(termeNettoye, NOMBRE_MAXIMAL_DE_RESULTATS + 1)

    return {
      aDAutresResultats: trouvees.length > NOMBRE_MAXIMAL_DE_RESULTATS,
      structures: trouvees.slice(0, NOMBRE_MAXIMAL_DE_RESULTATS).map(({ reseauActif, ...structure }) => ({
        ...structure,
        rattachement: rattachement(reseauActif, groupementId),
      })),
    }
  }
}

export interface StructuresARattacherLoader {
  // Structures non supprimées dont le nom, le SIRET/RIDET ou la commune correspond au terme, sans tenir compte
  // des majuscules ni des accents ; SIRET/RIDET exact en premier, puis nom exact.
  rechercher(terme: string, limite: number): Promise<ReadonlyArray<StructureTrouveeReadModel>>
}

export type StructuresARattacherReadModel = Readonly<{
  aDAutresResultats: boolean
  structures: ReadonlyArray<StructureARattacherReadModel>
}>

export type StructureARattacherReadModel = Omit<StructureTrouveeReadModel, 'reseauActif'> &
  Readonly<{ rattachement: Rattachement }>

export type StructureTrouveeReadModel = Readonly<{
  adresse: null | Readonly<{ codePostal: string; commune: string; departement: string; voie: string }>
  contactReferent: null | Readonly<{ email: string; fonction: string; nom: string; prenom: string }>
  id: number
  nom: string
  // Réseau (grand réseau) auquel la structure est rattachée, null si elle est libre.
  reseauActif: null | number
  ridet: null | string
  siret: null | string
  typologie: null | string
}>

type Rattachement = 'autreReseau' | 'libre' | 'monReseau'

type Query = Readonly<{
  groupementId?: number
  terme: string
}>

function rattachement(reseauActif: null | number, groupementId: number | undefined): Rattachement {
  if (reseauActif === null || groupementId === undefined) {
    return 'libre'
  }
  return reseauActif === groupementId ? 'monReseau' : 'autreReseau'
}
