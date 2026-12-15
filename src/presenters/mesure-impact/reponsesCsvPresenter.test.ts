import { describe, expect, it } from 'vitest'

import { reponsesCsvPresenter } from './reponsesCsvPresenter'
import { ReponsesReadModel } from '@/use-cases/mesure-impact/RecupererLesReponses'

describe('export CSV des réponses d’une campagne de mesure d’impact, une ligne par répondant', () => {
  it('donne le mois et le canal, puis une colonne par question dans l’ordre du questionnaire, précisions à part', () => {
    // WHEN
    const { contenu } = reponsesCsvPresenter(readModel)

    // THEN
    expect(contenu.split('\n')).toStrictEqual([
      '\uFEFFMois,Canal,"1. Pour quoi faire, avec le numérique ?","1. Autre, précisez",2. Un équipement à vous ?,' +
        '2. Lequel/lesquels ?,3. Avez-vous eu ce que vous attendiez ?,3. Pourquoi ?,4. Avant ?,5. Tablette,' +
        '5. Imprimante 3D,6. Votre code postal ?',
      '2026-11,En ligne,Travailler; Me soigner; Autre,"Jardiner, bricoler",Oui,Téléphone portable; Une liseuse,' +
        "Non pas du tout,'=SOMME(A1),2,Plutôt oui,,31670",
      '2026-12,Papier,,,,,,,,,,',
      '2026-11,Téléphone,,,Non,,Oui tout à fait,,5,,Plutôt non,',
    ])
  })

  it('sans réponse, le fichier ne contient que les en-têtes', () => {
    // WHEN
    const { contenu } = reponsesCsvPresenter({ ...readModel, reponses: [] })

    // THEN
    expect(contenu.split('\n')).toHaveLength(1)
  })

  it('nomme le fichier d’après la campagne, et les filtres appliqués', () => {
    // WHEN
    const sansFiltre = reponsesCsvPresenter(readModel)
    const filtre = reponsesCsvPresenter({
      ...readModel,
      filtres: { canal: 'papier', codePostal: '31670', mois: '2026-11' },
    })

    // THEN
    expect(sansFiltre.nomDuFichier).toBe('reponses-sicoval.csv')
    expect(filtre.nomDuFichier).toBe('reponses-sicoval-31670-2026-11-papier.csv')
  })
})

const readModel: ReponsesReadModel = {
  campagne: { identifiantPublic: 'sicoval' },
  filtres: {},
  questions: [
    {
      code: 'q1',
      optionAutre: 'autre',
      options: [
        { code: 'travailler', libelle: 'Travailler' },
        { code: 'soigner', libelle: 'Me soigner' },
        { code: 'autre', libelle: 'Autre' },
      ],
      partie: 'contexte',
      titre: 'Pour quoi faire, avec le numérique ?',
      type: 'choix-multiple',
    },
    {
      code: 'q2',
      lequel: {
        options: [
          { code: 'tablette', libelle: 'Tablette' },
          { code: 'telephone-portable', libelle: 'Téléphone portable' },
        ],
        parmiLesReponsesA: 'q1',
        siOption: 'oui',
      },
      options: [
        { code: 'oui', libelle: 'Oui' },
        { code: 'non', libelle: 'Non' },
      ],
      partie: 'contexte',
      titre: 'Un équipement à vous ?',
      type: 'choix-unique',
    },
    {
      code: 'q3',
      options: [
        { code: 'oui-tout-a-fait', libelle: 'Oui tout à fait' },
        { code: 'non-pas-du-tout', libelle: 'Non pas du tout' },
      ],
      optionsPourquoi: ['non-pas-du-tout'],
      partie: 'bilan',
      titre: 'Avez-vous eu ce que vous attendiez ?',
      type: 'choix-unique',
    },
    {
      code: 'q4',
      partie: 'bilan',
      poles: { maximum: 'Très à l’aise', minimum: 'Pas du tout à l’aise' },
      titre: 'Avant ?',
      type: 'echelle',
    },
    {
      code: 'q5',
      lignes: {
        options: [
          { code: 'tablette', libelle: 'Tablette' },
          { code: 'imprimante-3d', libelle: 'Imprimante 3D' },
        ],
        parmiLesReponsesA: 'q1',
      },
      options: [
        { code: 'plutot-oui', libelle: 'Plutôt oui' },
        { code: 'plutot-non', libelle: 'Plutôt non' },
      ],
      partie: 'bilan',
      titre: 'Mieux maîtriser les équipements ?',
      type: 'grille',
    },
    {
      code: 'q6',
      partie: 'vous',
      titre: 'Votre code postal ?',
      type: 'code-postal',
    },
  ],
  reponses: [
    {
      canal: 'en-ligne',
      contenu: {
        // Choix multiples rendus dans l'ordre du questionnaire, textes libres sur une seule ligne
        q1: { autre: 'Jardiner,\n  bricoler', valeur: ['soigner', 'autre', 'travailler'] },
        q2: { lequel: ['telephone-portable'], lequelTexte: 'Une liseuse', valeur: 'oui' },
        q3: { pourquoi: '=SOMME(A1)', valeur: 'non-pas-du-tout' },
        q4: { valeur: '2' },
        q5: { valeur: { tablette: 'plutot-oui' } },
        q6: { valeur: '31670' },
      },
      mois: '2026-11',
    },
    { canal: 'papier', contenu: {}, mois: '2026-12' },
    {
      canal: 'telephone',
      contenu: {
        q2: { valeur: 'non' },
        q3: { valeur: 'oui-tout-a-fait' },
        q4: { valeur: '5' },
        q5: { valeur: { 'imprimante-3d': 'plutot-non' } },
      },
      mois: '2026-11',
    },
  ],
}
