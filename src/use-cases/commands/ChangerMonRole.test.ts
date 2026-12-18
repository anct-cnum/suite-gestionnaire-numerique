import { beforeEach, describe, expect, it } from 'vitest'

import { ChangerMonRole } from './ChangerMonRole'
import {
  GetUtilisateurRepository,
  UpdateStructureUtilisateurRepository,
  UpdateUtilisateurRepository,
} from './shared/UtilisateurRepository'
import { utilisateurFactory } from '@/domain/testHelper'
import { Utilisateur, UtilisateurUidState } from '@/domain/Utilisateur'

describe('changer mon rôle', () => {
  beforeEach(() => {
    spiedUtilisateur = nullUtilisateur
    spiedStructureRetiree = undefined
  })

  it('ayant le rôle super admin quand un utilisateur change de rôle alors le rôle est modifié', async () => {
    // GIVEN
    const nouveauRole = 'Gestionnaire structure'
    const changerMonRole = new ChangerMonRole(utilisateurRepository)

    // WHEN
    const result = await changerMonRole.handle({
      nouveauRole,
      uidUtilisateurCourant: 1,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedUtilisateur.state).toStrictEqual(
      utilisateurFactory({
        isSuperAdmin: true,
        role: 'Gestionnaire structure',
        uid: { email: 'martin.tartempion@example.fr', value: 1 },
      }).state
    )
    expect(spiedStructureRetiree).toBeUndefined()
  })

  it('étant super admin rattaché à une structure quand je prends le rôle gestionnaire groupement alors ma structure de rattachement est retirée', async () => {
    // WHEN
    const result = await new ChangerMonRole(utilisateurRepository).handle({
      nouveauRole: 'Gestionnaire groupement',
      uidUtilisateurCourant: 3,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedUtilisateur.state.role.nom).toBe('Gestionnaire groupement')
    expect(spiedStructureRetiree).toStrictEqual({ idStructure: null, uid: 3 })
  })

  it('étant super admin hors bêta quand je prends le rôle gestionnaire groupement alors le rôle est modifié (#2467, T2)', async () => {
    // WHEN
    const result = await new ChangerMonRole(utilisateurRepository).handle({
      nouveauRole: 'Gestionnaire groupement',
      uidUtilisateurCourant: 1,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedUtilisateur.state.role.nom).toBe('Gestionnaire groupement')
    expect(spiedUtilisateur.isBetaTesteur).toBe(false)
  })

  it('n’étant pas super admin quand je prends le rôle gestionnaire groupement alors le rôle n’est pas modifié', async () => {
    // WHEN
    const result = await new ChangerMonRole(utilisateurRepository).handle({
      nouveauRole: 'Gestionnaire groupement',
      uidUtilisateurCourant: 2,
    })

    // THEN
    expect(result).toBe('utilisateurNonAutoriseAChangerSonRole')
    expect(spiedUtilisateur).toStrictEqual(nullUtilisateur)
    expect(spiedStructureRetiree).toBeUndefined()
  })

  it('n’ayant pas le rôle super admin quand un utilisateur change de rôle alors le rôle est n’est pas modifié', async () => {
    // GIVEN
    const nouveauRole = 'Gestionnaire structure'
    const changerMonRole = new ChangerMonRole(utilisateurRepository)

    // WHEN
    const result = await changerMonRole.handle({
      nouveauRole,
      uidUtilisateurCourant: 2,
    })

    // THEN
    expect(result).toBe('utilisateurNonAutoriseAChangerSonRole')
    expect(spiedUtilisateur).toStrictEqual(nullUtilisateur)
    expect(spiedStructureRetiree).toBeUndefined()
  })
})

const nullUtilisateur = {} as Utilisateur

let spiedUtilisateur: Utilisateur
let spiedStructureRetiree: Readonly<{ idStructure: null | number; uid: number }> | undefined

const utilisateurByUid: Readonly<Record<number, Utilisateur>> = {
  1: utilisateurFactory({
    isSuperAdmin: true,
    uid: { email: 'martin.tartempion@example.fr', value: 1 },
  }),
  2: utilisateurFactory({
    isSuperAdmin: false,
    uid: { email: 'martin.tartempion@example.fr', value: 2 },
  }),
  3: utilisateurFactory({
    isSuperAdmin: true,
    structureUid: 10,
    uid: { email: 'martin.tartempion@example.fr', value: 3 },
  }),
}

const utilisateurRepository = new (class
  implements GetUtilisateurRepository, UpdateStructureUtilisateurRepository, UpdateUtilisateurRepository
{
  async get(uid: UtilisateurUidState['value']): Promise<Utilisateur> {
    return Promise.resolve(utilisateurByUid[uid])
  }

  async update(utilisateur: Utilisateur): Promise<void> {
    spiedUtilisateur = utilisateur
    return Promise.resolve()
  }

  async updateStructure(uid: UtilisateurUidState['value'], idStructure: null | number): Promise<void> {
    spiedStructureRetiree = { idStructure, uid }
    return Promise.resolve()
  }
})()
