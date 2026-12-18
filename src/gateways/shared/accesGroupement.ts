// Espace groupement (#2372) : ouvert à tous les gestionnaires de groupement depuis #2467, et en lecture seule.
// Contrôlé à la résolution de l'utilisateur de session, donc commun aux pages, aux exports et aux actions.
export function verifierAccesGroupement(
  utilisateur: Readonly<{ role: string }>,
  action?: Readonly<{ ouverteAuxGroupements: boolean }>
): void {
  // Une action en cours est une écriture (avecJournalisationMin).
  if (utilisateur.role === 'gestionnaire_groupement' && action !== undefined && !action.ouverteAuxGroupements) {
    throw new LectureSeuleGroupementError()
  }
}

export class LectureSeuleGroupementError extends Error {
  constructor() {
    super('L’espace groupement est en lecture seule')
    this.name = 'LectureSeuleGroupementError'
  }
}
