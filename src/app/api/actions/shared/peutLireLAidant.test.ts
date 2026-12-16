import { describe, expect, it } from 'vitest'

import { peutLireLAidant } from './peutLireLAidant'
import PrismaAidantDetailsLoader from '@/gateways/AidantDetailsLoader'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaListeAidantsMediateursLoader } from '@/gateways/PrismaListeAidantsMediateursLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('lire la fiche d’un aidant', () => {
  describe('l’aidant figure dans la liste de l’utilisateur : accès', () => {
    it.each<Readonly<{ intention: string; perimetre: Perimetre; scopeFiltre: ScopeFiltre }>>([
      {
        intention: 'administrateur',
        perimetre: { utilisateur: administrateur },
        scopeFiltre: { type: 'national' },
      },
      {
        intention: 'gestionnaire région',
        perimetre: { departementsDeLaRegion: ['05', '26'], utilisateur: gestionnaireRegion },
        scopeFiltre: { codes: ['05', '26'], type: 'departemental' },
      },
      {
        intention: 'gestionnaire département',
        perimetre: { utilisateur: gestionnaireDepartement },
        scopeFiltre: { codes: ['05'], type: 'departemental' },
      },
      {
        intention: 'gestionnaire structure',
        perimetre: { utilisateur: gestionnaireStructure },
        scopeFiltre: { id: STRUCTURE_DU_DEMANDEUR, type: 'structure' },
      },
      {
        intention: 'gestionnaire structure simple membre d’une gouvernance',
        perimetre: {
          appartenances: [{ codeDepartement: '26', estCoporteur: false }],
          utilisateur: gestionnaireStructure,
        },
        scopeFiltre: { id: STRUCTURE_DU_DEMANDEUR, type: 'structure' },
      },
      {
        intention: 'gestionnaire d’une structure co-porteuse',
        perimetre: {
          appartenances: [
            { codeDepartement: '05', estCoporteur: true },
            { codeDepartement: '26', estCoporteur: false },
          ],
          utilisateur: gestionnaireStructure,
        },
        scopeFiltre: { codesCoportes: ['05'], id: STRUCTURE_DU_DEMANDEUR, type: 'structure_et_departements' },
      },
      {
        intention: 'gestionnaire d’un hub',
        perimetre: { territoire: ['05'], utilisateur: gestionnaireGroupement },
        scopeFiltre: { codes: ['05'], type: 'departemental' },
      },
      {
        intention: 'gestionnaire d’un grand réseau',
        perimetre: { utilisateur: gestionnaireGroupement },
        scopeFiltre: { id: GROUPEMENT, type: 'reseau' },
      },
    ])('$intention', async ({ perimetre, scopeFiltre }) => {
      // GIVEN
      etantDonneLePerimetre(perimetre)
      const estDansLaListe = vi
        .spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe')
        .mockResolvedValueOnce(true)

      // WHEN
      const lisible = await peutLireLAidant(String(AIDANT))

      // THEN
      expect(lisible).toBe(true)
      expect(estDansLaListe).toHaveBeenCalledWith(AIDANT, scopeFiltre)
    })
  })

  describe('l’aidant ne figure pas dans la liste de l’utilisateur', () => {
    it.each<Readonly<{ employeur: Employeur; intention: string; perimetre: Perimetre }>>([
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire région, aidant d’une structure de sa région',
        perimetre: { departementsDeLaRegion: ['05'], utilisateur: gestionnaireRegion },
      },
      {
        employeur: { codeDepartementEmployeur: '26', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire département, aidant d’une structure d’un autre département',
        perimetre: { utilisateur: gestionnaireDepartement },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire département sans département',
        perimetre: { utilisateur: { ...gestionnaireDepartement, departementCode: null } },
      },
      {
        employeur: { codeDepartementEmployeur: null, structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire département, aidant d’une structure sans adresse',
        perimetre: { utilisateur: gestionnaireDepartement },
      },
      {
        employeur: { codeDepartementEmployeur: null, structureEmployeuseId: null },
        intention: 'gestionnaire département, aidant sans employeur',
        perimetre: { utilisateur: gestionnaireDepartement },
      },
      {
        employeur: { codeDepartementEmployeur: '26', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire structure simple membre de la gouvernance de l’employeur',
        perimetre: {
          appartenances: [{ codeDepartement: '26', estCoporteur: false }],
          utilisateur: gestionnaireStructure,
        },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire structure sans structure',
        perimetre: { utilisateur: { ...gestionnaireStructure, structureId: null } },
      },
      {
        employeur: { codeDepartementEmployeur: '26', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire d’une structure co-porteuse, aidant d’un département où elle est simple membre',
        perimetre: {
          appartenances: [
            { codeDepartement: '05', estCoporteur: true },
            { codeDepartement: '26', estCoporteur: false },
          ],
          utilisateur: gestionnaireStructure,
        },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire d’un hub, aidant d’une structure de son territoire',
        perimetre: { territoire: ['05'], utilisateur: gestionnaireGroupement },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire d’un grand réseau',
        perimetre: { utilisateur: gestionnaireGroupement },
      },
    ])('refuse la fiche à un $intention', async ({ employeur, perimetre }) => {
      // GIVEN
      etantDonneLePerimetre(perimetre)
      vi.spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(false)
      vi.spyOn(PrismaAidantDetailsLoader.prototype, 'employeur').mockResolvedValueOnce(employeur)

      // WHEN
      const lisible = await peutLireLAidant(String(AIDANT))

      // THEN
      expect(lisible).toBe(false)
    })

    it.each<Readonly<{ employeur: Employeur; intention: string; perimetre: Perimetre }>>([
      {
        employeur: { codeDepartementEmployeur: null, structureEmployeuseId: null },
        intention: 'administrateur, aidant sans employeur',
        perimetre: { utilisateur: administrateur },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire département, aidant d’une structure de son département',
        perimetre: { utilisateur: gestionnaireDepartement },
      },
      {
        employeur: { codeDepartementEmployeur: '26', structureEmployeuseId: STRUCTURE_DU_DEMANDEUR },
        intention: 'gestionnaire structure, aidant de sa structure',
        perimetre: { utilisateur: gestionnaireStructure },
      },
      {
        employeur: { codeDepartementEmployeur: '05', structureEmployeuseId: AUTRE_STRUCTURE },
        intention: 'gestionnaire d’une structure co-porteuse, aidant d’une structure du département co-porté',
        perimetre: {
          appartenances: [{ codeDepartement: '05', estCoporteur: true }],
          utilisateur: gestionnaireStructure,
        },
      },
    ])('donne la fiche à un $intention, qui peut déjà le modifier', async ({ employeur, perimetre }) => {
      // GIVEN
      etantDonneLePerimetre(perimetre)
      vi.spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(false)
      const employeurDeLAidant = vi
        .spyOn(PrismaAidantDetailsLoader.prototype, 'employeur')
        .mockResolvedValueOnce(employeur)

      // WHEN
      const lisible = await peutLireLAidant(String(AIDANT))

      // THEN
      expect(lisible).toBe(true)
      expect(employeurDeLAidant).toHaveBeenCalledWith(AIDANT)
    })
  })

  it.each(['', '0', '012', '-3', '1e2', '12a', ' 12', '1.5', '1234567890123456'])(
    'refuse un identifiant d’aidant mal formé : « %s »',
    async (identifiant) => {
      // GIVEN
      etantDonneLePerimetre({ utilisateur: administrateur })
      const estDansLaListe = vi.spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe')
      const employeur = vi.spyOn(PrismaAidantDetailsLoader.prototype, 'employeur')

      // WHEN
      const lisible = await peutLireLAidant(identifiant)

      // THEN
      expect(lisible).toBe(false)
      expect(estDansLaListe).not.toHaveBeenCalled()
      expect(employeur).not.toHaveBeenCalled()
    }
  )

  it('refuse la lecture sans utilisateur actif en session', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockRejectedValueOnce(new Error('Utilisateur non trouvé'))
    const estDansLaListe = vi.spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe')

    // WHEN
    const lecture = peutLireLAidant(String(AIDANT))

    // THEN
    await expect(lecture).rejects.toThrow('Utilisateur non trouvé')
    expect(estDansLaListe).not.toHaveBeenCalled()
  })

  it('cherche l’utilisateur de la session', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(UTILISATEUR)
    const findById = vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(administrateur)
    vi.spyOn(PrismaListeAidantsMediateursLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(true)

    // WHEN
    await peutLireLAidant(String(AIDANT))

    // THEN
    expect(findById).toHaveBeenCalledWith(UTILISATEUR)
  })
})

const UTILISATEUR = 7
const STRUCTURE_DU_DEMANDEUR = 978
const AUTRE_STRUCTURE = 979
const AIDANT = 4321
const GROUPEMENT = 21

const administrateur = utilisateurReadModelFactory()

const gestionnaireRegion = utilisateurReadModelFactory({
  regionCode: '93',
  role: { ...administrateur.role, nom: 'Gestionnaire région', type: 'gestionnaire_region' },
})

const gestionnaireDepartement = utilisateurReadModelFactory({
  departementCode: '05',
  role: { ...administrateur.role, nom: 'Gestionnaire département', type: 'gestionnaire_departement' },
})

const gestionnaireStructure = utilisateurReadModelFactory({
  role: { ...administrateur.role, nom: 'Gestionnaire structure', type: 'gestionnaire_structure' },
  structureId: STRUCTURE_DU_DEMANDEUR,
})

const gestionnaireGroupement = utilisateurReadModelFactory({
  groupementId: GROUPEMENT,
  role: { ...administrateur.role, nom: 'Gestionnaire groupement', type: 'gestionnaire_groupement' },
})

function etantDonneLePerimetre({
  appartenances = [],
  departementsDeLaRegion = [],
  territoire = [],
  utilisateur,
}: Perimetre): void {
  vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(UTILISATEUR)
  vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateur)
  vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValue(appartenances)
  vi.spyOn(PrismaMembreLoader.prototype, 'getDepartementsByRegionCode').mockResolvedValue(departementsDeLaRegion)
  vi.spyOn(PrismaMembreLoader.prototype, 'getDepartementsByGroupementId').mockResolvedValue(territoire)
}

type Employeur = Awaited<ReturnType<PrismaAidantDetailsLoader['employeur']>>

type Perimetre = Readonly<{
  appartenances?: ReadonlyArray<Readonly<{ codeDepartement: string; estCoporteur: boolean }>>
  departementsDeLaRegion?: ReadonlyArray<string>
  territoire?: ReadonlyArray<string>
  utilisateur: UnUtilisateurReadModel
}>
