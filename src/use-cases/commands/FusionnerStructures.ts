import { CommandHandler, ResultAsync } from '../CommandHandler'

export class FusionnerStructures implements CommandHandler<Command, FusionFailure> {
  readonly #repository: StructureFusionRepository

  constructor(repository: StructureFusionRepository) {
    this.#repository = repository
  }

  async handle(command: Command): ResultAsync<FusionFailure> {
    if (command.idSurvivante === command.idAbsorbee) {
      return 'fusionImpossibleMemeStructure'
    }

    return this.#repository.fusionner({
      idAbsorbee: command.idAbsorbee,
      idSurvivante: command.idSurvivante,
      parUtilisateur: command.uidUtilisateur,
    })
  }
}

export interface StructureFusionRepository {
  fusionner(fusion: Fusion): ResultAsync<FusionFailure>
}

// La fusion = déplacer la TOTALITÉ des notions de l'absorbée vers la survivante puis soft-delete
// l'absorbée. On ne récupère JAMAIS les champs descriptifs de l'absorbée (dénomination, adresse, APE,
// catégorie juridique…) : la survivante garde les siens — importer ceux d'un doublon casserait la
// cohérence INSEE. Les identifiants d'identité (siret/ridet/rna) de l'absorbée sont abandonnés (loggés).
// Les ids de source tp/ac sont transférés (sinon le doublon ressuscite au resync) et bloquent en cas
// de conflit ; l'uuid coop est transféré si la survivante n'en porte pas, sinon abandonné et loggé
// (bascule ADR-002 : la coop référence la SA par id int, repointé par la fusion — l'uuid n'est plus
// un vecteur de resync).
export type Fusion = Readonly<{
  idAbsorbee: number
  idSurvivante: number
  parUtilisateur: number
}>

export type FusionFailure =
  | 'collisionIdentifiantSource'
  | 'collisionMembreGouvernance'
  // Une canonique (INSEE) peut être absorbée par une autre canonique (doublons inter-SIRET), mais
  // jamais par une antenne : on ne fait pas disparaître une entité INSEE au profit d'une variante.
  | 'fusionImpossibleCanoniqueDansAntenne'
  | 'fusionImpossibleMemeStructure'
  | 'structureIntrouvable'
  // Les deux structures sont rattachées à deux réseaux différents : il faut d'abord détacher l'une des deux (#2502).
  | 'structuresRattacheesADeuxReseaux'

type Command = Readonly<{
  idAbsorbee: number
  idSurvivante: number
  uidUtilisateur: number
}>
