import { describe, expect, it } from 'vitest'

import { modifierInformationsPersonnellesAidantAction } from './modifierInformationsPersonnellesAidantAction'
import PrismaAidantDetailsLoader from '@/gateways/AidantDetailsLoader'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaAidantRepository } from '@/gateways/PrismaAidantRepository'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { AidantDetailsReadModel } from '@/use-cases/queries/RecupererAidantDetails'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('modifier les informations personnelles d’un aidant action', () => {
  it('laisse remonter une erreur technique, pour qu’elle soit signalée à Sentry (#2390)', async () => {
    // GIVEN un administrateur, qui peut modifier un aidant sans structure employeuse.
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(PrismaAidantDetailsLoader.prototype, 'findById').mockResolvedValueOnce({
      codeDepartementEmployeur: null,
      structureEmployeuseId: null,
    } as AidantDetailsReadModel)
    vi.spyOn(PrismaAidantRepository.prototype, 'modifierInformationsPersonnelles').mockRejectedValueOnce(
      new Error('connexion à la base perdue')
    )

    // WHEN
    const messages = modifierInformationsPersonnellesAidantAction({
      aidantId: 42,
      emails: 'aidant@example.com',
      nom: 'Tartempion',
      path: '/aidant/42',
      prenom: 'Martin',
      telephone: '',
    })

    // THEN
    await expect(messages).rejects.toThrow('connexion à la base perdue')
  })

  it('refuse la modification d’un aidant sans structure employeuse à un utilisateur qui n’est pas administrateur', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({
        departementCode: '15',
        role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' },
      })
    )
    vi.spyOn(PrismaAidantDetailsLoader.prototype, 'findById').mockResolvedValueOnce({
      codeDepartementEmployeur: null,
      structureEmployeuseId: null,
    } as AidantDetailsReadModel)
    const modifier = vi.spyOn(PrismaAidantRepository.prototype, 'modifierInformationsPersonnelles')

    // WHEN
    const messages = await modifierInformationsPersonnellesAidantAction({
      aidantId: 42,
      emails: 'aidant@example.com',
      nom: 'Tartempion',
      path: '/aidant/42',
      prenom: 'Martin',
      telephone: '',
    })

    // THEN
    expect(messages).toStrictEqual(["Vous n'avez pas les droits pour modifier les informations de cet aidant."])
    expect(modifier).not.toHaveBeenCalled()
  })
})
