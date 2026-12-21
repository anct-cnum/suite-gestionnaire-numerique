import { describe, expect, it } from 'vitest'

import { rechercherDesStructuresARattacherAction } from './rechercherDesStructuresARattacherAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaStructuresARattacherLoader } from '@/gateways/PrismaStructuresARattacherLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('rechercher des structures à rattacher action', () => {
  it('le gestionnaire du réseau obtient les structures trouvées, situées par rapport à son réseau', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(gestionnaireDuGroupement(21))
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher').mockResolvedValueOnce([
      {
        adresse: null,
        contactReferent: null,
        id: 7,
        nom: 'Click connect',
        reseauActif: 21,
        ridet: null,
        siret: null,
        typologie: null,
      },
    ])

    // WHEN
    const viewModel = await rechercherDesStructuresARattacherAction({ groupementId: 21, recherche: 'click' })

    // THEN
    expect(rechercher).toHaveBeenCalledWith('click', 11)
    expect(viewModel.annonce).toBe('1 structure trouvée')
    expect(viewModel.structures).toMatchObject([{ estSelectionnable: false, id: 7, mention: 'Déjà dans votre réseau' }])
  })

  it.each([
    // Comme l'ajout, refusé à l'administrateur (#2473, RG2).
    { intention: 'à un administrateur', utilisateur: utilisateurReadModelFactory() },
    { intention: 'au gestionnaire d’un autre réseau', utilisateur: gestionnaireDuGroupement(22) },
    {
      intention: 'à un gestionnaire de département',
      utilisateur: utilisateurReadModelFactory({
        role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_departement' },
      }),
    },
  ])('ne renvoie rien $intention', async ({ utilisateur }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateur)
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher')

    // WHEN
    const viewModel = await rechercherDesStructuresARattacherAction({ groupementId: 21, recherche: 'click' })

    // THEN
    expect(viewModel).toStrictEqual({ annonce: 'Recherche réservée au gestionnaire du réseau', structures: [] })
    expect(rechercher).not.toHaveBeenCalled()
  })

  it('ne renvoie rien quand les paramètres sont invalides', async () => {
    // GIVEN
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher')

    // WHEN
    const viewModel = await rechercherDesStructuresARattacherAction({ groupementId: 0, recherche: 'click' })

    // THEN
    expect(viewModel).toStrictEqual({
      annonce: 'L’identifiant du groupement doit être un entier positif',
      structures: [],
    })
    expect(rechercher).not.toHaveBeenCalled()
  })
})

function gestionnaireDuGroupement(groupementId: number): UnUtilisateurReadModel {
  return utilisateurReadModelFactory({
    groupementId,
    role: { ...utilisateurReadModelFactory().role, type: 'gestionnaire_groupement' },
  })
}
