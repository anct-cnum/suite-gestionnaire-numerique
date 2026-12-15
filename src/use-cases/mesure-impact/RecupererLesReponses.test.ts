import { describe, expect, it } from 'vitest'

import { melangerAuHasard, RecupererLesReponses } from './RecupererLesReponses'
import { CampagneLoader, ReponsesDeLaCampagneLoader } from './RecupererLesResultats'
import { Campagne } from '@/domain/mesure-impact/Campagne'
import { questionnaireDeVersion } from '@/domain/mesure-impact/questionnaires'
import { ReponseEnregistree } from '@/domain/mesure-impact/Resultats'
import { epochTime, epochTimeMinusOneDay } from '@/shared/testHelper'

describe('récupérer les réponses d’une campagne de mesure d’impact, une par répondant', () => {
  it('donne les réponses filtrées, mélangées, avec le mois de dépôt seulement et les questions du questionnaire', async () => {
    // GIVEN
    const recuperer = new RecupererLesReponses(campagneLoader, reponsesLoader, inverser)

    // WHEN
    const reponses = await recuperer.handle({
      filtres: { canal: 'papier' },
      identifiantPublic: 'sicoval',
      structureId: 42,
    })

    // THEN
    expect(reponses).toMatchObject({
      campagne: { identifiantPublic: 'sicoval' },
      filtres: { canal: 'papier' },
      questions: questionnaireDeVersion('socle-v22')?.questions,
    })
    // Ni l'heure du dépôt ni aucun identifiant : rien ne relie une ligne à une passation
    expect(reponses !== null && reponses !== 'accesRefuse' && reponses.reponses).toStrictEqual([
      { canal: 'papier', contenu: { q26: { valeur: '31320' } }, mois: '1970-01' },
      { canal: 'papier', contenu: { q26: { valeur: '31670' } }, mois: '1969-12' },
    ])
  })

  it('refuse l’accès à une personne d’une autre structure', async () => {
    // WHEN
    const reponses = await new RecupererLesReponses(campagneLoader, reponsesLoader, inverser).handle({
      filtres: {},
      identifiantPublic: 'sicoval',
      structureId: 43,
    })

    // THEN
    expect(reponses).toBe('accesRefuse')
  })

  it('une campagne inconnue ne donne rien', async () => {
    // WHEN
    const reponses = await new RecupererLesReponses(campagneLoader, reponsesLoader, inverser).handle({
      filtres: {},
      identifiantPublic: 'inconnue',
      structureId: 42,
    })

    // THEN
    expect(reponses).toBeNull()
  })

  it('une campagne dont la version du questionnaire est inconnue ne donne rien', async () => {
    // WHEN
    const reponses = await new RecupererLesReponses(campagneLoader, reponsesLoader, inverser).handle({
      filtres: {},
      identifiantPublic: 'version-inconnue',
      structureId: 42,
    })

    // THEN
    expect(reponses).toBeNull()
  })

  it('le mélange au hasard garde toutes les réponses, sans en ajouter ni en retirer', () => {
    // GIVEN
    const elements = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

    // WHEN
    const melanges = melangerAuHasard(elements)

    // THEN
    expect(melanges.toSorted((un, autre) => un - autre)).toStrictEqual(elements)
    expect(elements).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })
})

// Mélange déterministe : l'ordre inverse du dépôt
function inverser<T>(elements: ReadonlyArray<T>): ReadonlyArray<T> {
  return elements.toReversed()
}

const campagneLoader: CampagneLoader = {
  async parIdentifiantPublic(identifiantPublic: string): Promise<Campagne | null> {
    if (identifiantPublic === 'inconnue') {
      return Promise.resolve(null)
    }
    return Promise.resolve(
      Campagne.create({
        fermeture: null,
        identifiantPublic,
        libelleTerritoire: 'Sicoval',
        nom: 'Campagne test',
        ouverture: epochTime,
        questionnaireVersion: identifiantPublic === 'sicoval' ? 'socle-v22' : 'socle-v0',
        structureId: 42,
        uid: { value: 7 },
      })
    )
  },
}

const reponsesLoader: ReponsesDeLaCampagneLoader = {
  async reponses(campagneUid: number): Promise<ReadonlyArray<ReponseEnregistree>> {
    return Promise.resolve(
      campagneUid === 7
        ? [
            {
              canal: 'papier',
              contenu: { q26: { valeur: '31670' } },
              depot: epochTimeMinusOneDay,
              questionnaireVersion: 'socle-v22',
            },
            {
              canal: 'en-ligne',
              contenu: { q26: { valeur: '31000' } },
              depot: epochTime,
              questionnaireVersion: 'socle-v22',
            },
            {
              canal: 'papier',
              contenu: { q26: { valeur: '31320' } },
              depot: epochTime,
              questionnaireVersion: 'socle-v22',
            },
          ]
        : []
    )
  },
}
