import * as nextCache from 'next/cache'
import { describe, expect, it, vi } from 'vitest'

import { changerMonGroupementAction } from './changerMonGroupementAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { ChangerMonGroupement } from '@/use-cases/commands/ChangerMonGroupement'
import { ListerLesGroupements } from '@/use-cases/queries/RecupererLesGroupements'

describe('changer mon groupement action', () => {
  it('étant donné un groupement correct, quand mon groupement est changé, alors cela modifie mon compte', async () => {
    // GIVEN
    vi.spyOn(ListerLesGroupements.prototype, 'handle').mockResolvedValueOnce(groupements)
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(nextCache, 'revalidatePath').mockReturnValueOnce(undefined)
    vi.spyOn(ChangerMonGroupement.prototype, 'handle').mockResolvedValueOnce('OK')

    // WHEN
    const messages = await changerMonGroupementAction({ nouvelIdGroupement: 21, path: '/' })

    // THEN
    expect(ChangerMonGroupement.prototype.handle).toHaveBeenCalledWith({
      nouvelIdGroupement: 21,
      uidUtilisateurCourant: 1,
    })
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/')
    expect(messages).toStrictEqual(['OK'])
  })

  it.each([
    {
      attendu: 'Le groupement n’est pas correct',
      intention: 'un groupement inconnu',
      nouvelIdGroupement: 999,
      path: '/',
    },
    { attendu: 'Le chemin doit être renseigné', intention: 'un path non renseigné', nouvelIdGroupement: 21, path: '' },
  ])('étant donné $intention, alors cela renvoie une erreur', async ({ attendu, nouvelIdGroupement, path }) => {
    // GIVEN
    vi.spyOn(ListerLesGroupements.prototype, 'handle').mockResolvedValue(groupements)

    // WHEN
    const messages = await changerMonGroupementAction({ nouvelIdGroupement, path })

    // THEN
    expect(messages).toStrictEqual([attendu])
  })
})

const groupements = [
  { id: 1, nom: 'Hinaura' },
  { id: 21, nom: 'La Poste' },
]
