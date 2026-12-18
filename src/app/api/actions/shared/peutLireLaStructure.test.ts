import { describe, expect, it } from 'vitest'

import { peutLireLaStructure } from './peutLireLaStructure'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaListeStructuresLoader } from '@/gateways/PrismaListeStructuresLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('lire la fiche d’une structure', () => {
  describe('la structure figure dans la liste de l’utilisateur : accès', () => {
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
          appartenances: { [STRUCTURE_DU_DEMANDEUR]: [{ codeDepartement: '26', estCoporteur: false }] },
          utilisateur: gestionnaireStructure,
        },
        scopeFiltre: { id: STRUCTURE_DU_DEMANDEUR, type: 'structure' },
      },
      {
        intention: 'gestionnaire d’une structure co-porteuse',
        perimetre: {
          appartenances: {
            [STRUCTURE_DU_DEMANDEUR]: [
              { codeDepartement: '05', estCoporteur: true },
              { codeDepartement: '26', estCoporteur: false },
            ],
          },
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
        .spyOn(PrismaListeStructuresLoader.prototype, 'estDansLaListe')
        .mockResolvedValueOnce(true)

      // WHEN
      const lisible = await peutLireLaStructure(STRUCTURE_LUE)

      // THEN
      expect(lisible).toBe(true)
      expect(estDansLaListe).toHaveBeenCalledWith(STRUCTURE_LUE, scopeFiltre)
    })
  })

  describe('la structure ne figure pas dans la liste de l’utilisateur', () => {
    it.each<Readonly<{ intention: string; perimetre: Perimetre }>>([
      {
        intention: 'gestionnaire région, structure membre d’une gouvernance de sa région',
        perimetre: {
          appartenances: { [STRUCTURE_LUE]: [{ codeDepartement: '05', estCoporteur: false }] },
          departementsDeLaRegion: ['05'],
          utilisateur: gestionnaireRegion,
        },
      },
      {
        intention: 'gestionnaire département, structure membre d’une autre gouvernance',
        perimetre: {
          appartenances: { [STRUCTURE_LUE]: [{ codeDepartement: '26', estCoporteur: false }] },
          utilisateur: gestionnaireDepartement,
        },
      },
      {
        intention: 'gestionnaire département sans département',
        perimetre: {
          appartenances: { [STRUCTURE_LUE]: [{ codeDepartement: '05', estCoporteur: false }] },
          utilisateur: { ...gestionnaireDepartement, departementCode: null },
        },
      },
      {
        intention: 'gestionnaire structure simple membre de la gouvernance de la structure',
        perimetre: {
          appartenances: {
            [STRUCTURE_DU_DEMANDEUR]: [{ codeDepartement: '26', estCoporteur: false }],
            [STRUCTURE_LUE]: [{ codeDepartement: '26', estCoporteur: false }],
          },
          utilisateur: gestionnaireStructure,
        },
      },
      {
        intention: 'gestionnaire structure sans structure',
        perimetre: { utilisateur: { ...gestionnaireStructure, structureId: null } },
      },
      {
        intention: 'gestionnaire d’une structure co-porteuse, structure d’un département où elle est simple membre',
        perimetre: {
          appartenances: {
            [STRUCTURE_DU_DEMANDEUR]: [
              { codeDepartement: '05', estCoporteur: true },
              { codeDepartement: '26', estCoporteur: false },
            ],
            [STRUCTURE_LUE]: [{ codeDepartement: '26', estCoporteur: false }],
          },
          utilisateur: gestionnaireStructure,
        },
      },
      {
        intention: 'gestionnaire d’un hub, structure membre d’une gouvernance de son territoire',
        perimetre: {
          appartenances: { [STRUCTURE_LUE]: [{ codeDepartement: '05', estCoporteur: false }] },
          territoire: ['05'],
          utilisateur: gestionnaireGroupement,
        },
      },
      {
        intention: 'gestionnaire d’un grand réseau',
        perimetre: { utilisateur: gestionnaireGroupement },
      },
    ])('refuse la fiche à un $intention', async ({ perimetre }) => {
      // GIVEN
      etantDonneLePerimetre(perimetre)
      vi.spyOn(PrismaListeStructuresLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(false)

      // WHEN
      const lisible = await peutLireLaStructure(STRUCTURE_LUE)

      // THEN
      expect(lisible).toBe(false)
    })

    it.each<Readonly<{ intention: string; perimetre: Perimetre }>>([
      {
        intention: 'administrateur, structure hors de la liste (supprimée)',
        perimetre: { utilisateur: administrateur },
      },
      {
        intention: 'gestionnaire département, structure membre de la gouvernance de son département',
        perimetre: {
          appartenances: { [STRUCTURE_LUE]: [{ codeDepartement: '05', estCoporteur: false }] },
          utilisateur: gestionnaireDepartement,
        },
      },
      {
        intention: 'gestionnaire structure, sa structure',
        perimetre: { structureLue: STRUCTURE_DU_DEMANDEUR, utilisateur: gestionnaireStructure },
      },
      {
        intention: 'gestionnaire d’une structure co-porteuse, structure membre de la gouvernance co-portée',
        perimetre: {
          appartenances: {
            [STRUCTURE_DU_DEMANDEUR]: [{ codeDepartement: '05', estCoporteur: true }],
            [STRUCTURE_LUE]: [{ codeDepartement: '05', estCoporteur: false }],
          },
          utilisateur: gestionnaireStructure,
        },
      },
    ])('donne la fiche à un $intention, qui peut déjà la modifier', async ({ perimetre }) => {
      // GIVEN
      etantDonneLePerimetre(perimetre)
      vi.spyOn(PrismaListeStructuresLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(false)

      // WHEN
      const lisible = await peutLireLaStructure(perimetre.structureLue ?? STRUCTURE_LUE)

      // THEN
      expect(lisible).toBe(true)
    })
  })

  it('refuse la lecture sans utilisateur actif en session', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockRejectedValueOnce(new Error('Utilisateur non trouvé'))
    const estDansLaListe = vi.spyOn(PrismaListeStructuresLoader.prototype, 'estDansLaListe')

    // WHEN
    const lecture = peutLireLaStructure(STRUCTURE_LUE)

    // THEN
    await expect(lecture).rejects.toThrow('Utilisateur non trouvé')
    expect(estDansLaListe).not.toHaveBeenCalled()
  })

  it('cherche l’utilisateur de la session', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(UTILISATEUR)
    const findById = vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(administrateur)
    vi.spyOn(PrismaListeStructuresLoader.prototype, 'estDansLaListe').mockResolvedValueOnce(true)

    // WHEN
    await peutLireLaStructure(STRUCTURE_LUE)

    // THEN
    expect(findById).toHaveBeenCalledWith(UTILISATEUR)
  })
})

const UTILISATEUR = 7
const STRUCTURE_DU_DEMANDEUR = 978
const STRUCTURE_LUE = 1234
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
  appartenances = {},
  departementsDeLaRegion = [],
  territoire = [],
  utilisateur,
}: Perimetre): void {
  vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(UTILISATEUR)
  vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateur)
  vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockImplementation(
    async (structureId) => Promise.resolve(appartenances[structureId] ?? [])
  )
  vi.spyOn(PrismaMembreLoader.prototype, 'getDepartementsByRegionCode').mockResolvedValue(departementsDeLaRegion)
  vi.spyOn(PrismaMembreLoader.prototype, 'getDepartementsByGroupementId').mockResolvedValue(territoire)
}

type Perimetre = Readonly<{
  appartenances?: Readonly<Record<number, ReadonlyArray<Readonly<{ codeDepartement: string; estCoporteur: boolean }>>>>
  departementsDeLaRegion?: ReadonlyArray<string>
  structureLue?: number
  territoire?: ReadonlyArray<string>
  utilisateur: UnUtilisateurReadModel
}>
