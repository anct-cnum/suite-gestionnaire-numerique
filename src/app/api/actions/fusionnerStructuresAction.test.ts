import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { fusionnerStructuresAction } from './fusionnerStructuresAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { FusionnerStructures } from '@/use-cases/commands/FusionnerStructures'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('fusionner des structures action', () => {
  it('fusionne et purge le cache quand un administrateur confirme, même non bêta-testeur', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ isBetaTesteur: false })
    )
    vi.spyOn(FusionnerStructures.prototype, 'handle').mockResolvedValueOnce('OK')
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)

    // WHEN
    const messages = await fusionnerStructuresAction({
      idsAbsorbees: [7],
      idSurvivante: 3,
      path: '/structures-doublons/comparer?ids=3,7',
    })

    // THEN
    expect(FusionnerStructures.prototype.handle).toHaveBeenCalledWith({
      idAbsorbee: 7,
      idSurvivante: 3,
      uidUtilisateur: 1,
    })
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/structures-doublons/comparer?ids=3,7')
    expect(messages).toStrictEqual(['OK'])
  })

  it('refuse la fusion à un utilisateur qui n’est pas administrateur', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' } })
    )
    const handle = vi.spyOn(FusionnerStructures.prototype, 'handle')

    // WHEN
    const messages = await fusionnerStructuresAction({
      idsAbsorbees: [7],
      idSurvivante: 3,
      path: '/structures-doublons/comparer?ids=3,7',
    })

    // THEN
    expect(messages).toStrictEqual(['Action réservée aux administrateurs'])
    expect(handle).not.toHaveBeenCalled()
  })

  it('explique le refus de fusionner deux structures rattachées à deux réseaux différents (#2502)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(FusionnerStructures.prototype, 'handle').mockResolvedValueOnce('structuresRattacheesADeuxReseaux')

    // WHEN
    const messages = await fusionnerStructuresAction({
      idsAbsorbees: [7],
      idSurvivante: 3,
      path: '/structures-doublons/comparer?ids=3,7',
    })

    // THEN
    expect(messages).toStrictEqual([
      'Structure 7 : Les deux structures sont rattachées à deux réseaux différents. Détachez d’abord l’une des deux de son réseau, puis fusionnez-les.',
    ])
  })

  it('renvoie une erreur de validation quand aucune structure à absorber n’est fournie', async () => {
    // WHEN
    const messages = await fusionnerStructuresAction({
      idsAbsorbees: [],
      idSurvivante: 3,
      path: '/structures-doublons/comparer?ids=3,7',
    })

    // THEN
    expect(messages).toStrictEqual(['Sélectionnez au moins une structure à fusionner'])
  })
})
