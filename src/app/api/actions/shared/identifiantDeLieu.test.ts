import { describe, expect, it } from 'vitest'

import { estUnIdentifiantDeLieu, identifiantDeLieuValidator } from './identifiantDeLieu'

describe('identifiant de lieu (#2427)', () => {
  it.each(['1', '42', '230597'])('accepte l’entier décimal %s', (identifiant) => {
    expect(estUnIdentifiantDeLieu(identifiant)).toBe(true)
  })

  it.each(['1e2', '12.5e1', '0x64', ' 100', '100 ', '+100', '-1', '100.0', '1_00', '0', '01', '1234567890123456'])(
    'refuse la forme ambiguë « %s »',
    (identifiant) => {
      expect(estUnIdentifiantDeLieu(identifiant)).toBe(false)
    }
  )

  it('garde le message « renseigné » pour un identifiant vide, sans autre message', () => {
    // WHEN
    const resultat = identifiantDeLieuValidator('L’identifiant doit être renseigné').safeParse('')

    // THEN
    expect(resultat.error?.issues.map(({ message }) => message)).toStrictEqual(['L’identifiant doit être renseigné'])
  })

  it('signale un identifiant non canonique', () => {
    // WHEN
    const resultat = identifiantDeLieuValidator('L’identifiant doit être renseigné').safeParse('1e2')

    // THEN
    expect(resultat.error?.issues.map(({ message }) => message)).toStrictEqual(["L'identifiant du lieu est invalide"])
  })
})
