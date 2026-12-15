import { QueryHandler } from '../QueryHandler'
import { CampagneLoader, ReponsesDeLaCampagneLoader } from './RecupererLesResultats'
import { Canal, Contenu, Question } from '@/domain/mesure-impact/Questionnaire'
import { questionnaireDeVersion } from '@/domain/mesure-impact/questionnaires'
import { filtrerLesReponses, Filtres, moisDuDepot } from '@/domain/mesure-impact/Resultats'

// Réponses filtrées de la campagne, une par répondant, pour la structure qui la porte. Rien ne doit relier une
// réponse à une passation : seul le mois du dépôt est donné, jamais l'heure ni un identifiant, et les réponses
// sont mélangées plutôt que rangées dans l'ordre du dépôt.
export class RecupererLesReponses implements QueryHandler<Query, 'accesRefuse' | null | ReponsesReadModel> {
  readonly #campagneLoader: CampagneLoader
  readonly #melanger: Melange
  readonly #reponsesLoader: ReponsesDeLaCampagneLoader

  constructor(
    campagneLoader: CampagneLoader,
    reponsesLoader: ReponsesDeLaCampagneLoader,
    melanger: Melange = melangerAuHasard
  ) {
    this.#campagneLoader = campagneLoader
    this.#melanger = melanger
    this.#reponsesLoader = reponsesLoader
  }

  async handle({ filtres, identifiantPublic, structureId }: Query): Promise<'accesRefuse' | null | ReponsesReadModel> {
    const campagne = await this.#campagneLoader.parIdentifiantPublic(identifiantPublic)
    if (campagne === null) {
      return null
    }
    if (!campagne.estPiloteePar(structureId ?? null)) {
      return 'accesRefuse'
    }
    const { questionnaireVersion, uid } = campagne.state
    const questionnaire = questionnaireDeVersion(questionnaireVersion)
    if (questionnaire === undefined) {
      return null
    }
    const reponses = filtrerLesReponses(questionnaire, await this.#reponsesLoader.reponses(uid.value), filtres)
    return {
      campagne: { identifiantPublic },
      filtres,
      questions: questionnaire.questions,
      reponses: this.#melanger(reponses).map(({ canal, contenu, depot }) => ({
        canal,
        contenu,
        mois: moisDuDepot(depot),
      })),
    }
  }
}

// Chaque réponse reçoit une clé tirée au hasard, et les réponses sont rangées selon cette clé
export function melangerAuHasard<T>(elements: ReadonlyArray<T>): ReadonlyArray<T> {
  const cles = crypto.getRandomValues(new Uint32Array(elements.length))
  return elements
    .map((element, index) => ({ cle: cles[index], element }))
    .toSorted((une, autre) => une.cle - autre.cle)
    .map(({ element }) => element)
}

export type ReponsesReadModel = Readonly<{
  campagne: Readonly<{ identifiantPublic: string }>
  filtres: Filtres
  questions: ReadonlyArray<Question>
  reponses: ReadonlyArray<Readonly<{ canal: Canal; contenu: Contenu; mois: string }>>
}>

type Melange = <T>(elements: ReadonlyArray<T>) => ReadonlyArray<T>

type Query = Readonly<{
  filtres: Filtres
  identifiantPublic: string
  // Absente pour une personne sans structure
  structureId?: number
}>
