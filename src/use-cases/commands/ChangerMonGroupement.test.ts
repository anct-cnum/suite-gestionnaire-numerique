import { beforeEach, describe, expect, it } from 'vitest'

import { ChangerMonGroupement } from './ChangerMonGroupement'
import { GetUtilisateurRepository, UpdateGroupementUtilisateurRepository } from './shared/UtilisateurRepository'
import { utilisateurFactory } from '@/domain/testHelper'
import { Utilisateur } from '@/domain/Utilisateur'

describe('changer mon groupement', () => {
  beforeEach(() => {
    spiedUidAndIdGroupement = null
  })

  it('étant super admin et bêta-testeur quand je change de groupement alors il est modifié', async () => {
    // WHEN
    const result = await new ChangerMonGroupement(
      utilisateurRepository({ isBetaTesteur: true, isSuperAdmin: true })
    ).handle({ nouvelIdGroupement: 21, uidUtilisateurCourant: 1 })

    // THEN
    expect(result).toBe('OK')
    expect(spiedUidAndIdGroupement).toStrictEqual({ idGroupement: 21, uid: 1 })
  })

  it.each([
    { intention: 'super admin hors bêta', isBetaTesteur: false, isSuperAdmin: true },
    { intention: 'bêta-testeur sans être super admin', isBetaTesteur: true, isSuperAdmin: false },
  ])('étant $intention quand je change de groupement alors il n’est pas modifié', async (droits) => {
    // WHEN
    const result = await new ChangerMonGroupement(utilisateurRepository(droits)).handle({
      nouvelIdGroupement: 21,
      uidUtilisateurCourant: 1,
    })

    // THEN
    expect(result).toBe('utilisateurNonAutoriseAChangerSonGroupement')
    expect(spiedUidAndIdGroupement).toBeNull()
  })
})

let spiedUidAndIdGroupement: null | Readonly<{ idGroupement: number; uid: number }>

function utilisateurRepository(
  droits: Readonly<{ isBetaTesteur: boolean; isSuperAdmin: boolean }>
): GetUtilisateurRepository & UpdateGroupementUtilisateurRepository {
  return {
    async get(): Promise<Utilisateur> {
      return Promise.resolve(utilisateurFactory(droits))
    },
    async updateGroupement(uid, idGroupement): Promise<void> {
      spiedUidAndIdGroupement = { idGroupement, uid }
      return Promise.resolve()
    },
  }
}
