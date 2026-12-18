import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { creerUnGroupementAction } from './creerUnGroupementAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { CreerUnGroupement, CreerUnGroupementFailure } from '@/use-cases/commands/CreerUnGroupement'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('créer un groupement action', () => {
  it('un administrateur crée le groupement et la liste des groupements est purgée du cache', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    const handle = vi.spyOn(CreerUnGroupement.prototype, 'handle').mockResolvedValueOnce('OK')
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await creerUnGroupementAction(hub)

    // THEN
    expect(handle).toHaveBeenCalledWith(hub)
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/groupements')
    expect(messages).toStrictEqual(['OK'])
  })

  it('renvoie les erreurs de validation quand les paramètres sont invalides', async () => {
    // GIVEN
    const handle = vi.spyOn(CreerUnGroupement.prototype, 'handle')

    // WHEN
    const messages = await creerUnGroupementAction({
      nom: '',
      structureDeRattachementId: 0,
      territoire: { departements: ['9741'], regions: ['1'] },
      type: 'groupe' as 'hub',
    })

    // THEN
    expect(messages).toStrictEqual([
      'Le nom du groupement doit être renseigné',
      'L’identifiant de la structure de rattachement doit être un entier positif',
      'Le code d’un département a 2 ou 3 caractères',
      'Le code d’une région a 2 caractères',
      'Le type doit être grand réseau ou hub',
    ])
    expect(handle).not.toHaveBeenCalled()
  })

  it.each<Readonly<{ echec: CreerUnGroupementFailure; message: string }>>([
    { echec: 'nomDejaPris', message: 'Ce nom est déjà pris par un autre groupement.' },
    { echec: 'nomObligatoire', message: 'Le nom du groupement doit être renseigné' },
    { echec: 'structureIntrouvable', message: 'Structure de rattachement introuvable' },
    { echec: 'territoireObligatoire', message: 'Le territoire d’un hub doit être renseigné' },
    { echec: 'territoireReserveAuxHubs', message: 'Seul un hub a un territoire' },
  ])('traduit l’échec $echec en message, sans purger le cache', async ({ echec, message }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(CreerUnGroupement.prototype, 'handle').mockResolvedValueOnce(echec)
    const revalidatePath = vi.spyOn(nextCache, 'revalidatePath')

    // WHEN
    const messages = await creerUnGroupementAction(hub)

    // THEN
    expect(messages).toStrictEqual([message])
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it.each(['gestionnaire_groupement', 'gestionnaire_departement', 'gestionnaire_structure'] as const)(
    'refuse l’action à un %s, sans rien créer (#2464, T10)',
    async (role) => {
      // GIVEN
      vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
      vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
        utilisateurReadModelFactory({
          groupementId: 21,
          role: { ...utilisateurReadModelFactory().role, type: role },
        })
      )
      const handle = vi.spyOn(CreerUnGroupement.prototype, 'handle')

      // WHEN
      const messages = await creerUnGroupementAction(hub)

      // THEN
      expect(messages).toStrictEqual(['Action réservée aux administrateurs'])
      expect(handle).not.toHaveBeenCalled()
    }
  )
})

const hub = {
  nom: 'Hub du Sud',
  structureDeRattachementId: 7,
  territoire: { departements: ['2A', '971'], regions: ['93'] },
  type: 'hub',
} as const
