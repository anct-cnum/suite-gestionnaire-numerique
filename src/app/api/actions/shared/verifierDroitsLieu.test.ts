import { describe, expect, it } from 'vitest'

import { departementsCoportesParLeDemandeur, verifierDroitsLieu } from './verifierDroitsLieu'
import { utilisateurFactory } from '@/domain/testHelper'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaLieuxDeLaStructureLoader } from '@/gateways/PrismaLieuxDeLaStructureLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaRecupererLieuDetailsLoader } from '@/gateways/PrismaRecupererLieuDetailsLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { lieuDetailsReadModelFactory, utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('vérifier les droits sur un lieu d’inclusion (helper des actions)', () => {
  // #2427 : `1e2` était contrôlé comme le lieu 1 (parseInt) puis écrit sur le lieu 100 (Number).
  it.each(['1e2', '12.5e1', '0x64', ' 42'])(
    'refuse l’identifiant non canonique « %s » avant toute lecture',
    async (identifiant) => {
      // GIVEN
      vi.spyOn(ssoGateway, 'getSessionUtilisateurId')
      vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer')

      // WHEN
      const verification = await verifierDroitsLieu(identifiant, { action: 'modifier', reserveAuxBetaTesteurs: false })

      // THEN
      expect(verification).toStrictEqual({ message: 'Identifiant de lieu invalide', statut: 'refus' })
      expect(ssoGateway.getSessionUtilisateurId).not.toHaveBeenCalled()
      expect(PrismaRecupererLieuDetailsLoader.prototype.recuperer).not.toHaveBeenCalled()
    }
  )

  it('contrôle et renvoie le même identifiant de lieu', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '75' })
    )

    // WHEN
    const verification = await verifierDroitsLieu('100', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(PrismaRecupererLieuDetailsLoader.prototype.recuperer).toHaveBeenCalledWith('100')
    expect(verification).toMatchObject({ lieuId: '100', statut: 'ok' })
  })

  it('autorise un administrateur et renvoie le lieu chargé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ role: 'Administrateur dispositif' })
    )
    const lieu = lieuDetailsReadModelFactory()
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(lieu)

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification).toStrictEqual({ lieu, lieuId: '42', statut: 'ok' })
  })

  it('ne consulte pas le flag bêta quand l’action n’y est pas réservée', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById')
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ role: 'Administrateur dispositif' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory()
    )

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification.statut).toBe('ok')
    expect(PrismaUtilisateurLoader.prototype.findById).not.toHaveBeenCalled()
  })

  it('laisse passer un administrateur dispositif hors bêta quand l’action est en ouverture progressive (#1951)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ isBetaTesteur: false })
    )
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ role: 'Administrateur dispositif' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory()
    )

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'supprimer', reserveAuxBetaTesteurs: true })

    // THEN
    expect(verification.statut).toBe('ok')
  })

  // #1716 : la porte bêta est ouverte. Un gestionnaire hors bêta n'est plus arrêté avant le
  // chargement du lieu — il est désormais jugé sur son seul périmètre.
  it('laisse passer un gestionnaire hors bêta sur un lieu de son périmètre (#1716)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ isBetaTesteur: false, role: roleGestionnaireDepartement })
    )
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
    )
    const lieu = lieuDetailsReadModelFactory({ codeDepartement: '75' })
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(lieu)

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'supprimer', reserveAuxBetaTesteurs: true })

    // THEN
    expect(verification).toStrictEqual({ lieu, lieuId: '42', statut: 'ok' })
  })

  // Le périmètre, lui, continue de refuser : ouvrir la porte bêta ne donne pas de droits
  // sur un lieu hors du territoire du gestionnaire (#1716).
  it('refuse toujours un gestionnaire hors bêta sur un lieu hors de son périmètre (#1716)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
      utilisateurReadModelFactory({ isBetaTesteur: false, role: roleGestionnaireDepartement })
    )
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '93' })
    )

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'supprimer', reserveAuxBetaTesteurs: true })

    // THEN
    expect(verification).toStrictEqual({
      message: "Vous n'avez pas les droits pour supprimer ce lieu",
      statut: 'refus',
    })
  })

  it('refuse quand le lieu est introuvable', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ role: 'Administrateur dispositif' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce({
      message: 'Lieu non trouvé',
      type: 'error',
    })

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification).toStrictEqual({ message: 'Lieu non trouvé', statut: 'refus' })
  })

  it('autorise un administrateur sur un lieu géré dans la Coop : le registre fait foi (#2105)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ role: 'Administrateur dispositif' })
    )
    const lieu = lieuDetailsReadModelFactory({ estLieuCoop: true })
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(lieu)

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'supprimer', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification).toStrictEqual({ lieu, lieuId: '42', statut: 'ok' })
  })

  it('applique à un lieu géré dans la Coop les droits du rôle, comme à tout lieu (#2105)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '93', estLieuCoop: true })
    )

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification).toStrictEqual({ message: "Vous n'avez pas les droits pour modifier ce lieu", statut: 'refus' })
  })

  it.each([
    { action: 'modifier' as const, message: "Vous n'avez pas les droits pour modifier ce lieu" },
    { action: 'supprimer' as const, message: "Vous n'avez pas les droits pour supprimer ce lieu" },
  ])(
    'refuse un gestionnaire hors de son département avec le message de l’action « $action »',
    async ({ action, message }) => {
      // GIVEN
      vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
      vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
        utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
      )
      vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
        lieuDetailsReadModelFactory({ codeDepartement: '93' })
      )

      // WHEN
      const verification = await verifierDroitsLieu('42', { action, reserveAuxBetaTesteurs: false })

      // THEN
      expect(verification).toStrictEqual({ message, statut: 'refus' })
    }
  )

  it('refuse un gestionnaire d’une autre structure dont la structure n’est membre d’aucune gouvernance, même si la structure du lieu l’est (#1979)', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '75', structureId: 42 })
    )
    vi.spyOn(PrismaLieuxDeLaStructureLoader.prototype, 'estLieuDeLaStructure').mockResolvedValueOnce(false)
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValueOnce([])

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification).toStrictEqual({ message: "Vous n'avez pas les droits pour modifier ce lieu", statut: 'refus' })
    expect(PrismaMembreLoader.prototype.getToutesAppartenancesParStructureId).toHaveBeenCalledWith(999)
    expect(PrismaMembreLoader.prototype.getToutesAppartenancesParStructureId).not.toHaveBeenCalledWith(42)
  })

  it.each([
    { attendu: 'ok', estCoporteur: true, intention: 'autorise un gestionnaire d’une structure co-porteuse' },
    { attendu: 'refus', estCoporteur: false, intention: 'refuse un gestionnaire d’une structure simple membre' },
  ])('$intention de la gouvernance du département du lieu (#2081)', async ({ attendu, estCoporteur }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '75', structureId: 42 })
    )
    vi.spyOn(PrismaLieuxDeLaStructureLoader.prototype, 'estLieuDeLaStructure').mockResolvedValueOnce(false)
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValueOnce([
      { codeDepartement: '75', estCoporteur },
    ])

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification.statut).toBe(attendu)
  })

  it('ne consulte ni les gouvernances ni les lieux de la structure pour un gestionnaire département', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeDepartement: '75' })
    )
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId')
    vi.spyOn(PrismaLieuxDeLaStructureLoader.prototype, 'estLieuDeLaStructure')

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification.statut).toBe('ok')
    expect(PrismaMembreLoader.prototype.getToutesAppartenancesParStructureId).not.toHaveBeenCalled()
    expect(PrismaLieuxDeLaStructureLoader.prototype.estLieuDeLaStructure).not.toHaveBeenCalled()
  })

  it.each([
    { attendu: 'ok', estDeLaStructure: true, intention: 'autorise' },
    { attendu: 'refus', estDeLaStructure: false, intention: 'refuse' },
  ])(
    '$intention un gestionnaire structure selon que le lieu est de sa structure, avec la définition du listing (#2092)',
    async ({ attendu, estDeLaStructure }) => {
      // GIVEN
      vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
      vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
        utilisateurFactory({ codeOrganisation: '999', role: 'Gestionnaire structure' })
      )
      vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
        lieuDetailsReadModelFactory({ codeDepartement: '75', structureId: 42 })
      )
      vi.spyOn(PrismaLieuxDeLaStructureLoader.prototype, 'estLieuDeLaStructure').mockResolvedValueOnce(estDeLaStructure)
      vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValueOnce([])

      // WHEN
      const verification = await verifierDroitsLieu('1788', { action: 'modifier', reserveAuxBetaTesteurs: false })

      // THEN
      expect(verification.statut).toBe(attendu)
      expect(PrismaLieuxDeLaStructureLoader.prototype.estLieuDeLaStructure).toHaveBeenCalledWith(1788, 999)
    }
  )

  it.each([
    { attendu: 'ok', codeRegion: '11', intention: 'autorise un gestionnaire région sur un lieu de sa région' },
    { attendu: 'refus', codeRegion: '84', intention: 'refuse un gestionnaire région sur un lieu d’une autre région' },
  ])('$intention (#2092)', async ({ attendu, codeRegion }) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
      utilisateurFactory({ codeOrganisation: '11', role: 'Gestionnaire région' })
    )
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer').mockResolvedValueOnce(
      lieuDetailsReadModelFactory({ codeRegion })
    )

    // WHEN
    const verification = await verifierDroitsLieu('42', { action: 'modifier', reserveAuxBetaTesteurs: false })

    // THEN
    expect(verification.statut).toBe(attendu)
  })
})

describe('départements co-portés par le demandeur (droits sur les lieux, partagés par la page et les actions)', () => {
  it('ne retient que les gouvernances dont la structure du demandeur est co-porteuse (#2081)', async () => {
    // GIVEN
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValueOnce([
      { codeDepartement: '05', estCoporteur: true },
      { codeDepartement: '26', estCoporteur: false },
    ])

    // WHEN
    const departements = await departementsCoportesParLeDemandeur(
      utilisateurFactory({ codeOrganisation: '4442', role: 'Gestionnaire structure' })
    )

    // THEN
    expect(departements).toStrictEqual(['05'])
    expect(PrismaMembreLoader.prototype.getToutesAppartenancesParStructureId).toHaveBeenCalledWith(4442)
  })

  it.each([
    { intention: 'un administrateur', role: 'Administrateur dispositif' as const },
    { intention: 'un gestionnaire département', role: 'Gestionnaire département' as const },
  ])('ne consulte pas les gouvernances pour $intention', async ({ role }) => {
    // GIVEN
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId')

    // WHEN
    const departements = await departementsCoportesParLeDemandeur(utilisateurFactory({ codeOrganisation: '05', role }))

    // THEN
    expect(departements).toStrictEqual([])
    expect(PrismaMembreLoader.prototype.getToutesAppartenancesParStructureId).not.toHaveBeenCalled()
  })
})

const roleGestionnaireDepartement = {
  ...utilisateurReadModelFactory().role,
  nom: 'Gestionnaire département',
  type: 'gestionnaire_departement' as const,
}
