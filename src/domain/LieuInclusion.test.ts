import { describe, expect, it } from 'vitest'

import { LieuInclusion } from './LieuInclusion'
import { Roles } from './Role'
import { utilisateurFactory } from './testHelper'

describe('lieu d’inclusion : qui peut le modifier', () => {
  it.each([
    {
      attendu: true,
      intention: 'un administrateur dispositif peut modifier n’importe quel lieu',
      utilisateur: utilisateurFactory({ role: 'Administrateur dispositif' }),
    },
    {
      attendu: true,
      intention: 'un gestionnaire département peut modifier un lieu de son département',
      utilisateur: utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire département ne peut pas modifier un lieu d’un autre département',
      utilisateur: utilisateurFactory({ codeOrganisation: '93', role: 'Gestionnaire département' }),
    },
    {
      attendu: true,
      estDeLaStructureDuDemandeur: true,
      intention: 'un gestionnaire structure peut modifier un lieu de sa structure',
      utilisateur: utilisateurFactory({ codeOrganisation: '42', role: 'Gestionnaire structure' }),
    },
    {
      attendu: false,
      estDeLaStructureDuDemandeur: true,
      intention: 'un gestionnaire département ne tire aucun droit des lieux de sa structure de rattachement',
      utilisateur: utilisateurFactory({ codeOrganisation: '93', role: 'Gestionnaire département' }),
    },
    {
      attendu: true,
      departementsCoportes: ['75'],
      intention: 'un gestionnaire d’une structure co-porteuse peut modifier un lieu du département de sa gouvernance',
      utilisateur: utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' }),
    },
    {
      attendu: false,
      departementsCoportes: ['93'],
      intention:
        'un gestionnaire d’une structure co-porteuse d’un autre département ne peut pas modifier un lieu tiers',
      utilisateur: utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire structure sans gouvernance ne peut pas modifier un lieu d’une autre structure',
      utilisateur: utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' }),
    },
    {
      attendu: false,
      departementsCoportes: ['75'],
      intention: 'un lieu sans département n’est modifiable par aucun gestionnaire',
      lieuSansDepartement: true,
      utilisateur: utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' }),
    },
    {
      attendu: true,
      intention: 'un gestionnaire région peut modifier un lieu de sa région',
      utilisateur: utilisateurFactory({ codeOrganisation: '11', role: 'Gestionnaire région' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire région ne peut pas modifier un lieu d’une autre région',
      utilisateur: utilisateurFactory({ codeOrganisation: '84', role: 'Gestionnaire région' }),
    },
    {
      attendu: true,
      estDansLePerimetreDuGroupement: true,
      intention: 'un gestionnaire groupement peut modifier un lieu de sa liste (MIN-ADR-008)',
      utilisateur: utilisateurFactory({ codeOrganisation: '21', role: 'Gestionnaire groupement' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire groupement ne peut pas modifier un lieu hors de sa liste, même de son département',
      utilisateur: utilisateurFactory({ codeOrganisation: '21', role: 'Gestionnaire groupement' }),
    },
    {
      attendu: false,
      intention: 'un lieu sans département n’est modifiable par aucun gestionnaire région',
      lieuSansDepartement: true,
      utilisateur: utilisateurFactory({ codeOrganisation: '11', role: 'Gestionnaire région' }),
    },
  ])(
    '$intention',
    ({
      attendu,
      departementsCoportes = [],
      estDansLePerimetreDuGroupement = false,
      estDeLaStructureDuDemandeur = false,
      lieuSansDepartement = false,
      utilisateur,
    }) => {
      // GIVEN un lieu de Paris (département 75, région 11)
      const lieu = lieuSansDepartement
        ? { estDansLePerimetreDuGroupement, estDeLaStructureDuDemandeur }
        : { codeDepartement: '75', codeRegion: '11', estDansLePerimetreDuGroupement, estDeLaStructureDuDemandeur }

      // WHEN
      const peutModifier = LieuInclusion.peutEtreModifiePar(utilisateur, lieu, departementsCoportes)

      // THEN
      expect(peutModifier).toBe(attendu)
    }
  )
})

describe('lieu d’inclusion : qui peut en créer un', () => {
  // La création ne contrôle aucun périmètre (#2226) : le périmètre gouverne la visibilité et la
  // gestion, pas le droit de créer. Trou assumé, et identique pour tous les rôles — un lieu créé
  // hors de son territoire, ou sans personne employée pour un gestionnaire de structure, sort de
  // la liste de son créateur aussitôt enregistré. Décision produit, pas un défaut.
  it('la création est ouverte, sans condition de rôle ni de territoire (#2226)', () => {
    // WHEN
    const peutCreer = LieuInclusion.peutEtreCreePar()

    // THEN
    expect(peutCreer).toBe(true)
  })

  it.each(Roles)('un lieu créé hors de son périmètre échappe à son créateur %s (#2226)', (role) => {
    // GIVEN
    const gestionnaireDu93 = utilisateurFactory({ codeOrganisation: '93', role })
    const lieuDu75 = { codeDepartement: '75', estDeLaStructureDuDemandeur: false }

    // WHEN
    const peutCreer = LieuInclusion.peutEtreCreePar()
    const peutModifier = LieuInclusion.peutEtreModifiePar(gestionnaireDu93, lieuDu75)

    // THEN
    expect(peutCreer).toBe(true)
    expect(peutModifier).toBe(role === 'Administrateur dispositif')
  })
})
