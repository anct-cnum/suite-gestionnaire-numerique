import { describe, expect, it } from 'vitest'

import { LectureSeuleGroupementError, verifierAccesGroupement } from './accesGroupement'

describe('accès à l’espace groupement (#2372, #2467)', () => {
  it('laisse passer un autre rôle, en écriture', () => {
    expect(() => {
      verifierAccesGroupement({ role: 'administrateur_dispositif' }, { ouverteAuxGroupements: false })
    }).not.toThrow()
  })

  it('laisse un gestionnaire de groupement lire, qu’il soit bêta-testeur ou non (#2467, T1)', () => {
    expect(() => {
      verifierAccesGroupement({ role: 'gestionnaire_groupement' })
    }).not.toThrow()
  })

  it('refuse à un gestionnaire de groupement une écriture non ouverte aux groupements (#2467, T3)', () => {
    expect(() => {
      verifierAccesGroupement({ role: 'gestionnaire_groupement' }, { ouverteAuxGroupements: false })
    }).toThrow(LectureSeuleGroupementError)
  })

  it('laisse un gestionnaire de groupement faire une action ouverte aux groupements, comme ajouter ou détacher une structure de son réseau (#2467, T4)', () => {
    expect(() => {
      verifierAccesGroupement({ role: 'gestionnaire_groupement' }, { ouverteAuxGroupements: true })
    }).not.toThrow()
  })
})
