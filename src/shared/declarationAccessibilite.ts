// Fiches de la déclaration d'accessibilité, une par site (vitrine, application connectée).
// La mention du pied de page est déduite de l'état de conformité de la fiche :
// la déclaration et le pied de page ne peuvent pas diverger.

export function declarationDuSite(vitrine: boolean): DeclarationAccessibilite {
  return vitrine ? declarationVitrine : declarationApplication
}

export function mentionPiedDePage(declaration: DeclarationAccessibilite): string {
  return `Accessibilité : ${libelleEtat[declaration.etat]}`
}

export const libelleEtat: Readonly<Record<EtatConformite, string>> = {
  non: 'non conforme',
  partiellement: 'partiellement conforme',
  totalement: 'totalement conforme',
}

// Documents de l'ANCT, repris de la déclaration de conseiller-numerique.gouv.fr (même document).
const documentStrategieAnct = 'https://docs.numerique.gouv.fr/docs/b8f7f83e-56cd-489f-a474-55ec325a2ba6/'

const strategieAnct: DeclarationAccessibilite['strategie'] = [
  { href: documentStrategieAnct, libelle: 'Schéma pluriannuel' },
  { href: documentStrategieAnct, libelle: 'Plan 2025' },
  { href: documentStrategieAnct, libelle: 'Bilan 2024' },
]

const emailAnct = 'societe.numerique@anct.gouv.fr'

// Déclaration établie par Arya Access à l'issue de l'audit de décembre 2026.
const declarationVitrine: DeclarationAccessibilite = {
  audit: {
    criteresApplicables: 53,
    criteresConformes: 41,
    criteresNonConformes: [
      {
        intitule: 'Chaque image de décoration est-elle correctement ignorée par les technologies d’assistance ?',
        numero: '1.2',
      },
      {
        intitule:
          'Pour chaque image porteuse d’information ayant une alternative textuelle, cette alternative est-elle ' +
          'pertinente (hors cas particuliers) ?',
        numero: '1.3',
      },
      {
        intitule: 'Chaque script est-il, si nécessaire, compatible avec les technologies d’assistance ?',
        numero: '7.1',
      },
      {
        intitule:
          'Dans chaque page web, les balises ne doivent pas être utilisées uniquement à des fins de présentation. ' +
          'Cette règle est-elle respectée ?',
        numero: '8.9',
      },
      {
        intitule: 'Dans chaque page web, l’information est-elle structurée par l’utilisation appropriée de titres ?',
        numero: '9.1',
      },
      {
        intitule: 'Dans chaque page web, la structure du document est-elle cohérente (hors cas particuliers) ?',
        numero: '9.2',
      },
      { intitule: 'Dans chaque page web, chaque liste est-elle correctement structurée ?', numero: '9.3' },
      {
        intitule:
          'Dans le site web, des feuilles de styles sont-elles utilisées pour contrôler la présentation de ' +
          'l’information ?',
        numero: '10.1',
      },
      {
        intitule:
          'Dans chaque page web, le texte reste-t-il lisible lorsque la taille des caractères est augmentée jusqu’à ' +
          '200 %, au moins (hors cas particuliers) ?',
        numero: '10.4',
      },
      {
        intitule: 'Dans chaque page web, pour chaque élément recevant le focus, la prise de focus est-elle visible ?',
        numero: '10.7',
      },
      {
        intitule:
          'Dans chaque page web, les propriétés d’espacement du texte peuvent-elles être redéfinies par ' +
          'l’utilisateur sans perte de contenu ou de fonctionnalité (hors cas particuliers) ?',
        numero: '10.12',
      },
      {
        intitule:
          'Les zones de regroupement de contenus présentes dans plusieurs pages web (zones d’en-tête, de navigation ' +
          'principale, de contenu principal, de pied de page et de moteur de recherche) peuvent-elles être ' +
          'atteintes ou évitées ?',
        numero: '12.6',
      },
    ],
    periode: 'décembre 2026',
    prestataire: 'Arya Access',
    tauxConformite: '77,36\u00a0%',
    tauxMoyen: '92,54\u00a0%',
    versionReferentiel: '4.1.2',
  },
  contact: {
    adresse: 'Agence nationale de la cohésion des territoires, 20 avenue de Ségur, 75007 Paris',
    email: emailAnct,
    responsable: 'le responsable du site',
  },
  contenusNonSoumis: [
    'Les fichiers disponibles dans des formats bureautiques publiés avant le 23 septembre 2018.',
    'Les contenus de tiers qui ne sont ni financés ni développés par l’organisme concerné et qui ne sont pas sous ' +
      'son contrôle.',
  ],
  dateEtablissement: '07/12/2026',
  echantillon: [
    { chemin: '/', page: 'Accueil' },
    { chemin: '/lieux', page: 'Lieux' },
    { chemin: '/dispositifs', page: 'Dispositifs' },
    { chemin: '/outils-numeriques', page: 'Outils numériques' },
    { chemin: '/donnees-territoriales', page: 'Données territoriales' },
    { chemin: '/donnees-territoriales/synthese-et-indicateurs/departement/41', page: 'Synthèse et indicateurs' },
    { chemin: '/donnees-territoriales/lieux-inclusion/departement/41', page: 'Lieux d’inclusion' },
    { chemin: '/donnees-territoriales/mediateurs-numeriques/departement/41', page: 'Médiateurs numériques' },
    { chemin: '/donnees-territoriales/gouvernances/departement/41', page: 'Gouvernances' },
    { chemin: '/donnees-territoriales/feuille-de-route/departement/41', page: 'Feuille de route' },
    { chemin: '/mentions-legales', page: 'Mentions légales' },
    { chemin: '/accessibilite', page: 'Accessibilité' },
    { chemin: '/plan-du-site', page: 'Plan du site' },
  ],
  environnementTest: ['NVDA 2026 et Firefox 156', 'JAWS 2025 et Firefox 156', 'VoiceOver et Safari'],
  etat: 'partiellement',
  generateur: false,
  intitules: {
    contact: 'Retour d’information et contact',
    recours: 'Voies de recours',
    technologies: 'Technologies utilisées pour la réalisation du site',
  },
  limitationsConnues: [],
  outils: [
    'WCAG Contrast checker (extension)',
    'Web Developer (extension)',
    'Headings Map (extension)',
    'Outils de développement du navigateur',
  ],
  site: { nom: 'Inclusion Numérique', url: 'https://inclusion-numerique.anct.gouv.fr/' },
  strategie: strategieAnct,
  technologies: ['HTML5', 'CSS', 'JavaScript'],
}

// Application connectée : pas encore auditée, texte inchangé.
const declarationApplication: DeclarationAccessibilite = {
  contact: {
    adresse: '20 avenue de Ségur, 75007 Paris',
    delaiReponse: '2 jours ouvrés',
    email: emailAnct,
    responsable: 'le responsable de Mon Inclusion Numérique',
  },
  contenusNonSoumis: [],
  dateEtablissement: '24 juillet 2026',
  echantillon: [],
  environnementTest: [],
  etat: 'non',
  generateur: true,
  intitules: {
    contact: 'Amélioration et contact',
    recours: 'Voie de recours',
    technologies: 'Technologies utilisées',
  },
  limitationsConnues: [
    {
      detail: 'ne sont pas toujours accessibles à la navigation au clavier. Solution\u00a0: les rendre cliquables.',
      titre: "«\u00a0i\u00a0» d'information",
    },
    { detail: "n'apparaît qu'au Tab arrière. À corriger.", titre: "Lien d'évitement" },
    {
      detail: 'le titre de cette page est «\u00a0Mes utilisateurs\u00a0». Solution\u00a0: modifier le titre.',
      titre: 'Titre de la page «\u00a0Mon équipe\u00a0»',
    },
    {
      detail:
        "lorsque je sélectionne le titre d'un filtre, je retourne dans la page sans quitter la fenêtre de filtre. " +
        'À corriger.',
      titre: 'Problème de navigation au clavier dans les statistiques',
    },
    {
      detail:
        'certaines phrases dans les statistiques et dans le suivi des aidants sont coupées lorsque le zoom est à ' +
        "200\u00a0%. Il y a parfois besoin d'un défilement horizontal. À corriger.",
      titre: 'Phrases coupées au zoom 200\u00a0%',
    },
  ],
  outils: [],
  site: { nom: 'Mon Inclusion Numérique', url: 'https://mon.inclusion-numerique.anct.gouv.fr/' },
  strategie: strategieAnct,
  technologies: ['HTML', 'CSS', 'JavaScript'],
}

export type DeclarationAccessibilite = Readonly<{
  // Absent tant que le site n'a pas été audité.
  audit?: Audit
  contact: Readonly<{
    adresse: string
    delaiReponse?: string
    email: string
    responsable: string
  }>
  contenusNonSoumis: ReadonlyArray<string>
  dateEtablissement: string
  echantillon: ReadonlyArray<Readonly<{ chemin: string; page: string }>>
  environnementTest: ReadonlyArray<string>
  etat: EtatConformite
  // Mention « créée grâce au Générateur de Déclaration d'Accessibilité ».
  generateur: boolean
  intitules: Readonly<{ contact: string; recours: string; technologies: string }>
  // Limitations relevées sans audit, avec leur solution.
  limitationsConnues: ReadonlyArray<Readonly<{ detail: string; titre: string }>>
  outils: ReadonlyArray<string>
  site: Readonly<{ nom: string; url: string }>
  strategie: ReadonlyArray<Readonly<{ href: string; libelle: string }>>
  technologies: ReadonlyArray<string>
}>

type EtatConformite = 'non' | 'partiellement' | 'totalement'

type Audit = Readonly<{
  criteresApplicables: number
  criteresConformes: number
  criteresNonConformes: ReadonlyArray<Readonly<{ intitule: string; numero: string }>>
  periode: string
  prestataire: string
  tauxConformite: string
  tauxMoyen: string
  versionReferentiel: string
}>
