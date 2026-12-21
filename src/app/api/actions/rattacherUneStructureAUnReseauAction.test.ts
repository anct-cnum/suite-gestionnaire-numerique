import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { rattacherUneStructureAUnReseauAction } from './rattacherUneStructureAUnReseauAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  RattacherUneStructureAUnReseau,
  RattacherUneStructureFailure,
} from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('rattacher une structure à un réseau action', () => {
  it('le gestionnaire du réseau (#2442) rattache la structure et le cache de la page est purgé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(gestionnaireDuGroupement(21))
    vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle').mockResolvedValueOnce('OK')
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })

    // THEN
    expect(RattacherUneStructureAUnReseau.prototype.handle).toHaveBeenCalledWith({ groupementId: 21, structureId: 7 })
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/liste-structures')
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

  it.each<Readonly<{ echec: RattacherUneStructureFailure; message: string }>>([
    {
      echec: 'structureRattacheeAUnAutreReseau',
      message: 'Cette structure ne peut pas être ajoutée : elle est déjà rattachée à un réseau.',
    },
    {
      echec: 'structureDejaRattachee',
      message: 'Cette structure ne peut pas être ajoutée : elle est déjà rattachée à un réseau.',
    },
    { echec: 'groupementNonReseau', message: 'Seul un grand réseau peut recevoir des structures' },
    { echec: 'structureIntrouvable', message: 'Structure introuvable' },
  ])('traduit l’échec $echec en message', async ({ echec, message }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(gestionnaireDuGroupement(21))
    vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle').mockResolvedValueOnce(echec)

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })

    // THEN
    expect(messages).toStrictEqual([message])
  })

  it.each([
    // Il consulte les groupements, le gestionnaire du réseau gère ses structures (#2473, RG2).
    { intention: 'un administrateur', utilisateur: utilisateurReadModelFactory() },
    { intention: 'le gestionnaire d’un autre réseau (#2442, T17)', utilisateur: gestionnaireDuGroupement(22) },
    {
      intention: 'un gestionnaire de département',
      utilisateur: utilisateurReadModelFactory({
        role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' },
      }),
    },
  ])('refuse l’action à $intention, sans rien enregistrer', async ({ utilisateur }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateur)
    const handle = vi.spyOn(RattacherUneStructureAUnReseau.prototype, 'handle')

    // WHEN
    const messages = await rattacherUneStructureAUnReseauAction({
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
