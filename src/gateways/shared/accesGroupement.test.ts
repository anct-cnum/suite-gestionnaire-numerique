import { describe, expect, it } from 'vitest'

import { EspaceGroupementFermeError, LectureSeuleGroupementError, verifierAccesGroupement } from './accesGroupement'

describe('accès à l’espace groupement (#2372)', () => {
  it.each([
    { intention: 'un autre rôle hors bêta, en écriture', isBetaTesteur: false, role: 'gestionnaire_structure' },
    { intention: 'un autre rôle bêta-testeur, en écriture', isBetaTesteur: true, role: 'administrateur_dispositif' },
  ])('laisse passer $intention', ({ isBetaTesteur, role }) => {
    expect(() => {
      verifierAccesGroupement({ isBetaTesteur, role }, { ouverteAuxGroupements: false })
    }).not.toThrow()
  })

  it('refuse un gestionnaire de groupement hors bêta', () => {
    expect(() => {
      verifierAccesGroupement({ isBetaTesteur: false, role: 'gestionnaire_groupement' })
    }).toThrow(EspaceGroupementFermeError)
  })

  it('laisse un gestionnaire de groupement bêta-testeur lire', () => {
    expect(() => {
      verifierAccesGroupement({ isBetaTesteur: true, role: 'gestionnaire_groupement' })
    }).not.toThrow()
  })

  it('refuse l’écriture à un gestionnaire de groupement bêta-testeur', () => {
    expect(() => {
      verifierAccesGroupement(
        { isBetaTesteur: true, role: 'gestionnaire_groupement' },
        { ouverteAuxGroupements: false }
      )
    }).toThrow(LectureSeuleGroupementError)
  })

  it('laisse un gestionnaire de groupement bêta-testeur agir sur son compte et son équipe', () => {
    expect(() => {
      verifierAccesGroupement({ isBetaTesteur: true, role: 'gestionnaire_groupement' }, { ouverteAuxGroupements: true })
    }).not.toThrow()
  })
})
