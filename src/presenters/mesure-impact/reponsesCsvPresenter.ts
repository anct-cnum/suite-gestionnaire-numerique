import { filtresEnParametres } from './filtresDesResultats'
import { escapeCSV } from '@/shared/csv'
import { ReponsesReadModel } from '@/use-cases/mesure-impact/RecupererLesReponses'

// Une ligne par répondant, pour croiser les réponses entre elles : le mois du dépôt et le canal, puis une colonne
// par question, dans l'ordre du questionnaire. Une précision (« Autre, précisez », « Lequel/lesquels ? »,
// « Pourquoi ? ») a sa propre colonne, juste après sa question ; une grille a une colonne par ligne. Une question
// non posée ou sans réponse laisse sa cellule vide.
export function reponsesCsvPresenter(readModel: ReponsesReadModel): ReponsesCsvViewModel {
  const { campagne, filtres, questions, reponses } = readModel
  const colonnes = questions.flatMap((question, index) => colonnesDeLaQuestion(question, index + 1))
  const lignes = [
    ['Mois', 'Canal', ...colonnes.map(({ entete }) => entete)],
    ...reponses.map(({ canal, contenu, mois }) => [
      mois,
      CANAUX[canal],
      ...colonnes.map(({ code, valeur }) => valeur(contenu[code])),
    ]),
  ]
  return {
    contenu: `\uFEFF${lignes.map(enLigne).join('\n')}`,
    nomDuFichier: `${['reponses', campagne.identifiantPublic, ...filtresEnParametres(filtres).map(([, valeur]) => valeur)].join('-')}.csv`,
  }
}

type ReponsesCsvViewModel = Readonly<{
  contenu: string
  nomDuFichier: string
}>

const CANAUX: Readonly<Record<Reponse['canal'], string>> = {
  'en-ligne': 'En ligne',
  papier: 'Papier',
  telephone: 'Téléphone',
}

// Les choix d'une question à choix multiple, dans une même cellule
const SEPARATEUR = '; '

function colonnesDeLaQuestion(question: Question, numero: number): ReadonlyArray<Colonne> {
  const { code, titre } = question
  function colonne(libelle: string, valeur: Colonne['valeur']): Colonne {
    return { code, entete: `${numero}. ${libelle}`, valeur }
  }
  const autre = colonne('Autre, précisez', (reponse) => texte(reponse?.autre))
  switch (question.type) {
    case 'choix-multiple':
      return [
        colonne(titre, (reponse) => libelles(question.options, codesDe(reponse))),
        ...(question.optionAutre === undefined ? [] : [autre]),
      ]
    case 'choix-unique': {
      const { lequel, optionAutre, options, optionsPourquoi } = question
      return [
        colonne(titre, (reponse) => libelles(options, codesDe(reponse))),
        ...(optionAutre === undefined ? [] : [autre]),
        ...(lequel === undefined
          ? []
          : [
              colonne('Lequel/lesquels ?', (reponse) =>
                [libelles(lequel.options, reponse?.lequel ?? []), texte(reponse?.lequelTexte)]
                  .filter((valeur) => valeur !== '')
                  .join(SEPARATEUR)
              ),
            ]),
        ...(optionsPourquoi === undefined ? [] : [colonne('Pourquoi ?', (reponse) => texte(reponse?.pourquoi))]),
      ]
    }
    case 'code-postal':
    case 'echelle':
      return [colonne(titre, (reponse) => (typeof reponse?.valeur === 'string' ? reponse.valeur : ''))]
    case 'grille':
      return question.lignes.options.map((ligne) =>
        colonne(ligne.libelle, (reponse) => {
          const valeur = reponse?.valeur
          const choix = estUneGrille(valeur) ? valeur[ligne.code] : undefined
          return libelles(question.options, choix === undefined ? [] : [choix])
        })
      )
  }
}

// Libellés des options choisies, dans l'ordre du questionnaire
function libelles(options: ReadonlyArray<Option>, codes: ReadonlyArray<string>): string {
  return options
    .filter((option) => codes.includes(option.code))
    .map(({ libelle }) => libelle)
    .join(SEPARATEUR)
}

function codesDe(reponse: ReponseQuestion | undefined): ReadonlyArray<string> {
  const valeur = reponse?.valeur
  if (typeof valeur === 'string') {
    return [valeur]
  }
  return estUneListe(valeur) ? valeur : []
}

function estUneListe(valeur: undefined | Valeur): valeur is ReadonlyArray<string> {
  return Array.isArray(valeur)
}

function estUneGrille(valeur: undefined | Valeur): valeur is Readonly<Record<string, string>> {
  return typeof valeur === 'object' && !Array.isArray(valeur)
}

// Un texte libre tient sur une ligne du tableur
function texte(saisi: string | undefined): string {
  return (saisi ?? '').replace(/\s+/g, ' ').trim()
}

// Une valeur saisie librement ne peut pas devenir une formule dans le tableur (voir escapeCSV)
function enLigne(valeurs: ReadonlyArray<string>): string {
  return valeurs.map(escapeCSV).join(',')
}

type Colonne = Readonly<{
  code: string
  entete: string
  valeur(reponse: ReponseQuestion | undefined): string
}>

type Question = ReponsesReadModel['questions'][number]

type Reponse = ReponsesReadModel['reponses'][number]

type ReponseQuestion = NonNullable<Reponse['contenu'][string]>

type Valeur = ReponseQuestion['valeur']

type Option = Extract<Question, { type: 'choix-unique' }>['options'][number]
