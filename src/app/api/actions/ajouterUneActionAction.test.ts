import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { ajouterUneActionAction } from './ajouterUneActionAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { AjouterUneAction } from '@/use-cases/commands/AjouterUneAction'

describe('ajouter une action action', () => {
  it('quand une action est ajoutée avec tous ses champs requis, alors cela renvoie un succès', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)
    vi.spyOn(AjouterUneAction.prototype, 'handle').mockResolvedValueOnce('OK')

    // WHEN
    const messages = await ajouterUneActionAction({
      anneeDeDebut: '2026',
      anneeDeFin: '2027',
      besoins: ['etablir_diagnostic_territorial'],
      budgetGlobal: 1000,
      coFinancements: [],
      contexte: 'Un contexte',
      description: 'Une description qui est obligatoire',
      destinataires: ['userFooId'],
      feuilleDeRoute: 'uidFeuilleDeRoute',
      gouvernance: 'gouvernanceFooId',
      nom: 'Structurer une filière de reconditionnement locale 1',
      path: '/some/path',
      porteurs: ['userFooId'],
    })

    // THEN
    expect(messages).toStrictEqual(['OK'])
  })

  it('quand la description contient du HTML malveillant, alors elle est assainie avant l’enregistrement', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)
    vi.spyOn(AjouterUneAction.prototype, 'handle').mockResolvedValueOnce('OK')

    // WHEN
    await ajouterUneActionAction({
      anneeDeDebut: '2026',
      anneeDeFin: '2027',
      besoins: ['etablir_diagnostic_territorial'],
      budgetGlobal: 1000,
      coFinancements: [],
      contexte: 'Un contexte',
      description: '<p>Contenu légitime</p><script>alert("xss")</script><img src="x" onerror="alert(1)">',
      destinataires: ['userFooId'],
      feuilleDeRoute: 'uidFeuilleDeRoute',
      gouvernance: 'gouvernanceFooId',
      nom: 'Structurer une filière de reconditionnement locale 1',
      path: '/some/path',
      porteurs: ['userFooId'],
    })

    // THEN
    expect(AjouterUneAction.prototype.handle).toHaveBeenCalledWith(
      expect.objectContaining({ description: '<p>Contenu légitime</p>' })
    )
  })
})
