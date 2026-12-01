// Espace groupement (#2372) : réservé aux bêta-testeurs et en lecture seule pendant la bêta.
// Contrôlé à la résolution de l'utilisateur de session, donc commun aux pages, aux exports et aux actions.
export function verifierAccesGroupement(
  utilisateur: Readonly<{ isBetaTesteur: boolean; role: string }>,
  action?: Readonly<{ ouverteAuxGroupements: boolean }>
): void {
  if (utilisateur.role !== 'gestionnaire_groupement') {
    return
  }
  if (!utilisateur.isBetaTesteur) {
    throw new EspaceGroupementFermeError()
  }
  // Une action en cours est une écriture (avecJournalisationMin).
  if (action !== undefined && !action.ouverteAuxGroupements) {
    throw new LectureSeuleGroupementError()
  }
}

export class EspaceGroupementFermeError extends Error {
  constructor() {
    super('L’espace groupement n’est pas encore ouvert')
    this.name = 'EspaceGroupementFermeError'
  }
}

export class LectureSeuleGroupementError extends Error {
  constructor() {
    super('L’espace groupement est en lecture seule')
    this.name = 'LectureSeuleGroupementError'
  }
}
