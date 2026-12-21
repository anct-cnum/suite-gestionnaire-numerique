import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { detacherUneStructureDUnReseauAction } from './detacherUneStructureDUnReseauAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  DetacherUneStructureDUnReseau,
  DetacherUneStructureFailure,
} from '@/use-cases/commands/DetacherUneStructureDUnReseau'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('détacher une structure d’un réseau action', () => {
  it('le gestionnaire du réseau (#2444) détache la structure et le cache de la page est purgé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(gestionnaireDuGroupement(21))
    vi.spyOn(DetacherUneStructureDUnReseau.prototype, 'handle').mockResolvedValueOnce('OK')
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await detacherUneStructureDUnReseauAction({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })

    // THEN
    expect(DetacherUneStructureDUnReseau.prototype.handle).toHaveBeenCalledWith({ groupementId: 21, structureId: 7 })
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/liste-structures')
    expect(messages).toStrictEqual(['OK'])
  })

  it('renvoie les erreurs de validation quand les paramètres sont invalides', async () => {
    // WHEN
    const messages = await detacherUneStructureDUnReseauAction({ groupementId: 0, path: '', structureId: -1 })

    // THEN
    expect(messages).toStrictEqual([
      'L’identifiant du groupement doit être un entier positif',
      'Le chemin doit être renseigné',
      'L’identifiant de la structure doit être un entier positif',
    ])
  })

  it.each<Readonly<{ echec: DetacherUneStructureFailure; message: string }>>([
    { echec: 'rattachementIntrouvable', message: 'Cette structure n’est plus rattachée à votre réseau.' },
    { echec: 'groupementNonReseau', message: 'Seul un grand réseau peut détacher des structures' },
  ])('traduit l’échec $echec en message et purge le cache de la page', async ({ echec, message }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(gestionnaireDuGroupement(21))
    vi.spyOn(DetacherUneStructureDUnReseau.prototype, 'handle').mockResolvedValueOnce(echec)
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await detacherUneStructureDUnReseauAction({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })

    // THEN
    expect(messages).toStrictEqual([message])
    // La structure a pu être détachée entre-temps par un autre gestionnaire : la liste est rafraîchie (#2444, RG10)
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/liste-structures')
  })

  it.each([
    // Il consulte les groupements, le gestionnaire du réseau gère ses structures (#2473, RG2).
    { intention: 'un administrateur', utilisateur: utilisateurReadModelFactory() },
    { intention: 'le gestionnaire d’un autre réseau (#2444, T15)', utilisateur: gestionnaireDuGroupement(22) },
    {
      intention: 'un gestionnaire de département',
      utilisateur: utilisateurReadModelFactory({
        role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' },
      }),
    },
  ])('refuse l’action à $intention, sans rien modifier', async ({ utilisateur }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateur)
    const handle = vi.spyOn(DetacherUneStructureDUnReseau.prototype, 'handle')

    // WHEN
    const messages = await detacherUneStructureDUnReseauAction({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })

    // THEN
    expect(messages).toStrictEqual(['Action réservée au gestionnaire du réseau'])
    expect(handle).not.toHaveBeenCalled()
  })
})

function gestionnaireDuGroupement(groupementId: number): UnUtilisateurReadModel {
  return utilisateurReadModelFactory({
    groupementId,
    role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_groupement' },
  })
}
