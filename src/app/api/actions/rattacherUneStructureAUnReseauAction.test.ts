import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { rattacherUneStructureAUnReseauAction } from './rattacherUneStructureAUnReseauAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { RattacherUneStructureAUnReseau } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('rattacher une structure à un réseau action', () => {
  it('un administrateur rattache la structure et le cache de la page est purgé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle').mockResolvedValueOnce('OK')
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: 21,
      path: '/groupements/21',
      structureId: 7,
    })

    // THEN
    expect(RattacherUneStructureAUnReseau.prototype.handle).toHaveBeenCalledWith({ groupementId: 21, structureId: 7 })
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/groupements/21')
    expect(messages).toStrictEqual(['OK'])
  })

  it('renvoie les erreurs de validation quand les paramètres sont invalides', async () => {
    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({ groupementId: 0, path: '', structureId: -1 })

    // THEN
    expect(messages).toStrictEqual([
      'L’identifiant du groupement doit être un entier positif',
      'Le chemin doit être renseigné',
      'L’identifiant de la structure doit être un entier positif',
    ])
  })

  it('traduit l’échec en message', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle').mockResolvedValueOnce(
      'structureRattacheeAUnAutreReseau'
    )

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: 21,
      path: '/groupements/21',
      structureId: 7,
    })

    // THEN
    expect(messages).toStrictEqual([
      'Cette structure est rattachée à un autre réseau : détachez-la d’abord de ce réseau',
    ])
  })

  it('refuse l’action à un utilisateur qui n’est pas administrateur', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' } })
    )
    const handle = vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle')

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: 21,
      path: '/groupements/21',
      structureId: 7,
    })

    // THEN
    expect(messages).toStrictEqual(['Action réservée aux administrateurs'])
    expect(handle).not.toHaveBeenCalled()
  })
})
