import { describe, expect, it } from 'vitest'

import { rechercherUneStructureDeRattachementAction } from './rechercherUneStructureDeRattachementAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaStructuresARattacherLoader } from '@/gateways/PrismaStructuresARattacherLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('rechercher une structure de rattachement action', () => {
  it('un administrateur obtient les structures trouvées, toutes sélectionnables, même dans un réseau (#2464, RG9)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher').mockResolvedValueOnce([
      {
        adresse: null,
        contactReferent: null,
        id: 7,
        nom: 'Croix-Rouge française',
        reseauActif: 22,
        ridet: null,
        siret: '77567227200017',
        typologie: null,
      },
    ])

    // WHEN
    const viewModel = await rechercherUneStructureDeRattachementAction({ recherche: 'croix' })

    // THEN
    expect(rechercher).toHaveBeenCalledWith('croix', 11)
    expect(viewModel.annonce).toBe('1 structure trouvée')
    expect(viewModel.structures).toMatchObject([{ estSelectionnable: true, id: 7, mention: null }])
  })

  it.each(['gestionnaire_groupement', 'gestionnaire_departement'] as const)('ne renvoie rien à un %s', async (role) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ groupementId: 21, role: { ...utilisateurReadModelFactory().role, type: role } })
    )
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher')

    // WHEN
    const viewModel = await rechercherUneStructureDeRattachementAction({ recherche: 'croix' })

    // THEN
    expect(viewModel).toStrictEqual({ annonce: 'Recherche réservée aux administrateurs', structures: [] })
    expect(rechercher).not.toHaveBeenCalled()
  })

  it('ne renvoie rien quand les paramètres sont invalides', async () => {
    // GIVEN
    const rechercher = vi.spyOn(PrismaStructuresARattacherLoader.prototype, 'rechercher')

    // WHEN
    const viewModel = await rechercherUneStructureDeRattachementAction({ recherche: 42 as unknown as string })

    // THEN
    expect(viewModel).toStrictEqual({ annonce: 'La recherche doit être un texte', structures: [] })
    expect(rechercher).not.toHaveBeenCalled()
  })
})
