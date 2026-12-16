import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaListeStructuresLoader } from './PrismaListeStructuresLoader'
import { creerUneStructure, creerUnGroupement, creerUnUtilisateur } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'
import {
  FiltresListeStructures,
  ListeStructuresReadModel,
  StructureListeReadModel,
} from '@/use-cases/queries/RecupererListeStructures'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('liste structures loader', () => {
  beforeAll(async () => {
    // Même verrou que les fichiers qui valident des structures en base (fusion) : sans lui, ce nettoyage
    // échoue si l'une d'elles porte un rattachement ou une appartenance au même moment.
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await prisma.main_structure_administrative.deleteMany()
    await prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  describe('périmètre d’accès', () => {
    it('en scope départemental, seules les structures des départements autorisés sont visibles', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Structure Rhône' })
      await creerUneStructure({ departementCode: '75', id: 2, nom: 'Structure Paris' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ scopeFiltre: { codes: ['69'], type: 'departemental' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Structure Rhône'])
    })

    it('en scope structure, seule la structure de l’utilisateur est visible', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Ma structure' })
      await creerUneStructure({ departementCode: '69', id: 2, nom: 'Autre structure du département' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ scopeFiltre: { id: 1, type: 'structure' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Ma structure'])
    })

    it('en scope réseau, seules les structures rattachées et non détachées sont visibles', async () => {
      // GIVEN
      await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
      await creerUnGroupement({ id: 22, nom: 'UNAF', type: 'grand_reseau' })
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Rattachée' })
      await creerUneStructure({ departementCode: '75', id: 2, nom: 'Détachée' })
      await creerUneStructure({ departementCode: '75', id: 3, nom: 'Autre réseau' })
      await creerUneStructure({ departementCode: '75', id: 4, nom: 'Sans réseau' })
      await prisma.groupementStructureRecord.createMany({
        data: [
          { groupementId: 21, origine: 'import', structureAdministrativeId: 1 },
          { detacheLe: epochTime, groupementId: 21, origine: 'import', structureAdministrativeId: 2 },
          { groupementId: 22, origine: 'import', structureAdministrativeId: 3 },
        ],
      })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ scopeFiltre: { id: 21, type: 'reseau' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Rattachée'])
    })

    it('en scope réseau, le filtre département ne garde que les structures du réseau de ce département (#2372 RG8)', async () => {
      // GIVEN
      await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
      await creerUneStructure({ departementCode: '75', id: 1, nom: 'Du réseau à Paris' })
      await creerUneStructure({ departementCode: '69', id: 2, nom: 'Du réseau dans le Rhône' })
      await creerUneStructure({ departementCode: '75', id: 3, nom: 'Hors réseau à Paris' })
      await prisma.groupementStructureRecord.createMany({
        data: [
          { groupementId: 21, origine: 'import', structureAdministrativeId: 1 },
          { groupementId: 21, origine: 'import', structureAdministrativeId: 2 },
        ],
      })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ geographique: { code: '75', type: 'departement' }, scopeFiltre: { id: 21, type: 'reseau' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Du réseau à Paris'])
    })

    it('en scope réseau sans groupement, aucune structure n’est visible', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Structure Rhône' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({ scopeFiltre: { id: 0, type: 'reseau' } }))

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual([])
    })

    it('en scope structure co-porteuse, sa structure et celles des départements co-portés sont visibles, pas celles d’un département où elle est simple membre', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '75', id: 1, nom: 'Ma structure hors département co-porté' })
      await creerUneStructure({ departementCode: '05', id: 2, nom: 'Structure du département co-porté' })
      await creerUneStructure({ departementCode: '26', id: 3, nom: 'Structure du département membre' })
      await creerUneStructure({ departementCode: '75', id: 4, nom: 'Autre structure de mon département' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ scopeFiltre: { codesCoportes: ['05'], id: 1, type: 'structure_et_departements' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual([
        'Ma structure hors département co-porté',
        'Structure du département co-porté',
      ])
    })

    it('l’export d’une structure co-porteuse contient les mêmes structures que sa liste', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '75', id: 1, nom: 'Ma structure hors département co-porté' })
      await creerUneStructure({ departementCode: '05', id: 2, nom: 'Structure du département co-porté' })
      await creerUneStructure({ departementCode: '26', id: 3, nom: 'Structure du département membre' })

      // WHEN
      const structures = await new PrismaListeStructuresLoader().getForExport(
        filtres({ scopeFiltre: { codesCoportes: ['05'], id: 1, type: 'structure_et_departements' } })
      )

      // THEN
      expect((structures as Array<StructureListeReadModel>).map((structure) => structure.nom)).toStrictEqual([
        'Ma structure hors département co-porté',
        'Structure du département co-porté',
      ])
    })

    it('en scope national, toutes les structures sont visibles sauf les structures supprimées', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Structure Rhône' })
      await creerUneStructure({ id: 2, nom: 'Structure sans adresse' })
      await creerUneStructure({ deleted_at: epochTime, departementCode: '75', id: 3, nom: 'Structure supprimée' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({}))

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Structure Rhône', 'Structure sans adresse'])
    })

    it('en scope national, le filtre géographique du drawer restreint au département choisi', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Structure Rhône' })
      await creerUneStructure({ departementCode: '75', id: 2, nom: 'Structure Paris' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ geographique: { code: '75', type: 'departement' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Structure Paris'])
    })

    it('en scope national, le filtre géographique du drawer restreint aux départements de la région choisie', async () => {
      // GIVEN
      await creerUneStructure({ departementCode: '69', id: 1, nom: 'Structure Rhône' })
      await creerUneStructure({ departementCode: '75', id: 2, nom: 'Structure Paris' })

      // WHEN — région Auvergne-Rhône-Alpes (84) contient le Rhône (69)
      const readModel = await new PrismaListeStructuresLoader().get(
        filtres({ geographique: { code: '84', type: 'region' } })
      )

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Structure Rhône'])
    })
  })

  describe('recherche', () => {
    it('la recherche porte sur le nom, insensible à la casse, et sur le SIRET', async () => {
      // GIVEN
      await creerUneStructure({ id: 1, identifiantEtablissement: '11111111111111', nom: 'Association Connect 71' })
      await creerUneStructure({ id: 2, identifiantEtablissement: '22222222222222', nom: 'Emmaüs Connect' })
      await creerUneStructure({ id: 3, identifiantEtablissement: '33333000000000', nom: 'Déclic Ardèche' })

      // WHEN
      const parNom = await new PrismaListeStructuresLoader().get(filtres({ recherche: 'coNNect' }))
      const parSiret = await new PrismaListeStructuresLoader().get(filtres({ recherche: '33333' }))

      // THEN
      expect(nomsDesStructures(parNom)).toStrictEqual(['Association Connect 71', 'Emmaüs Connect'])
      expect(nomsDesStructures(parSiret)).toStrictEqual(['Déclic Ardèche'])
    })

    it('la recherche porte aussi sur la dénomination d’antenne', async () => {
      // GIVEN
      await creerUneStructure({
        denomination_antenne: 'Antenne de Lyon',
        id: 1,
        nom: 'Grand réseau national',
      })
      await creerUneStructure({ id: 2, nom: 'Autre structure' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({ recherche: 'lyon' }))

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Antenne de Lyon'])
    })
  })

  describe('filtre labellisation / habilitation', () => {
    it('le filtre conseiller numérique retient les structures avec label actif ou poste actif, pas les labels expirés seuls ni les postes rendus', async () => {
      // GIVEN
      await creerUnUtilisateur({ id: 7 })
      await creerUneStructure({ id: 1, nom: 'Labellisée récemment' })
      await creerUneAttestation(1, ilYaDesMois(2))
      await creerUneStructure({ id: 2, nom: 'Label expiré avec poste actif' })
      await creerUneAttestation(2, ilYaDesMois(18))
      await creerUnPoste(2, 'occupe')
      await creerUneStructure({ id: 3, nom: 'Label expiré sans poste' })
      await creerUneAttestation(3, ilYaDesMois(18))
      await creerUneStructure({ id: 4, nom: 'Sans rien' })
      await creerUneStructure({ id: 5, nom: 'Poste vacant' })
      await creerUnPoste(5, 'vacant')
      await creerUneStructure({ id: 6, nom: 'Poste rendu' })
      await creerUnPoste(6, 'rendu')

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({ labellisation: 'conseiller-numerique' }))

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual([
        'Label expiré avec poste actif',
        'Labellisée récemment',
        'Poste vacant',
      ])
    })

    it('le filtre aidants connect retient les structures rattachées à Aidants Connect', async () => {
      // GIVEN
      await creerUneStructure({ id: 1, nom: 'Habilitée', structure_ac_id: '019520f0-0000-7000-8000-000000000001' })
      await creerUneStructure({ id: 2, nom: 'Non habilitée' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({ labellisation: 'aidants-connect' }))

      // THEN
      expect(nomsDesStructures(readModel)).toStrictEqual(['Habilitée'])
    })
  })

  describe('indicateurs', () => {
    it('les indicateurs comptent les structures habilitées Aidants Connect et labellisées conum (label actif ou poste actif), recherche comprise', async () => {
      // GIVEN
      await creerUnUtilisateur({ id: 7 })
      await creerUneStructure({ id: 1, nom: 'Habilitée AC', structure_ac_id: '019520f0-0000-7000-8000-000000000001' })
      await creerUneStructure({ id: 2, nom: 'Labellisée conum' })
      await creerUneAttestation(2, ilYaDesMois(2))
      await creerUneStructure({ id: 3, nom: 'Label expiré' })
      await creerUneAttestation(3, ilYaDesMois(18))
      await creerUneStructure({ id: 4, nom: 'Avec poste actif seulement' })
      await creerUnPoste(4, 'occupe')

      // WHEN
      const sansRecherche = await new PrismaListeStructuresLoader().get(filtres({}))
      const avecRecherche = await new PrismaListeStructuresLoader().get(filtres({ recherche: 'Habilitée' }))

      // THEN
      expect(sansRecherche).toMatchObject({
        total: 4,
        totalHabiliteesAidantsConnect: 1,
        totalLabelliseesConseillerNumerique: 2,
        totalStructures: 4,
      })
      expect(avecRecherche).toMatchObject({
        total: 1,
        totalHabiliteesAidantsConnect: 1,
        totalLabelliseesConseillerNumerique: 0,
        totalStructures: 1,
      })
    })
  })

  describe('liste et pagination', () => {
    it('les structures sont triées par nom avec leurs informations et paginées', async () => {
      // GIVEN
      await creerUnUtilisateur({ id: 7 })
      await creerUneStructure({
        adresse: '3 BIS AVENUE CHARLES DE GAULLE',
        codePostal: '69002',
        commune: 'LYON',
        departementCode: '69',
        id: 1,
        identifiantEtablissement: '41816609600069',
        nom: 'Bravo',
        structure_ac_id: '019520f0-0000-7000-8000-000000000001',
      })
      await creerUneAttestation(1, ilYaDesMois(2))
      await creerUnPoste(1, 'occupe')
      await creerUneStructure({ id: 2, nom: 'Alpha' })
      await creerUneStructure({ id: 3, nom: 'Charlie' })

      // WHEN
      const readModel = await new PrismaListeStructuresLoader().get(filtres({ pagination: { limite: 2, page: 1 } }))

      // THEN
      expect(readModel).toMatchObject({
        displayPagination: true,
        limite: 2,
        page: 1,
        total: 3,
        totalPages: 2,
      })
      const listeReadModel = readModel as ListeStructuresReadModel
      expect(listeReadModel.structures).toHaveLength(2)
      expect(listeReadModel.structures[0].nom).toBe('Alpha')
      expect(listeReadModel.structures[1]).toMatchObject({
        adresse: '3 BIS AVENUE CHARLES DE GAULLE - Dept 69',
        codePostal: '69002',
        commune: 'LYON',
        estHabiliteeAidantsConnect: true,
        id: 1,
        nom: 'Bravo',
        possedePosteConumActif: true,
        siret: '41816609600069',
      })
      expect(listeReadModel.structures[1].derniereAttestationLabelConum).not.toBeNull()
    })
  })

  describe('export', () => {
    it('l’export retourne toutes les structures du périmètre sans pagination', async () => {
      // GIVEN
      await creerUneStructure({ id: 1, nom: 'Bravo' })
      await creerUneStructure({ id: 2, nom: 'Alpha' })
      await creerUneStructure({ id: 3, nom: 'Charlie' })

      // WHEN
      const structures = await new PrismaListeStructuresLoader().getForExport(
        filtres({ pagination: { limite: 2, page: 1 } })
      )

      // THEN
      const structuresExport = structures as Array<StructureListeReadModel>
      expect(structuresExport.map((structure) => structure.nom)).toStrictEqual(['Alpha', 'Bravo', 'Charlie'])
    })
  })

  // Lire la fiche d'une structure = la trouver dans sa liste : même périmètre que la liste (MIN-ADR-009).
  describe('structure dans la liste', () => {
    it.each<Readonly<{ attendu: boolean; intention: string; scopeFiltre: ScopeFiltre; structureId: number }>>([
      { attendu: true, intention: 'national : une structure', scopeFiltre: { type: 'national' }, structureId: 2 },
      {
        attendu: false,
        intention: 'national : une structure supprimée',
        scopeFiltre: { type: 'national' },
        structureId: 6,
      },
      {
        attendu: true,
        intention: 'départemental : une structure du département',
        scopeFiltre: { codes: ['05'], type: 'departemental' },
        structureId: 2,
      },
      {
        attendu: false,
        intention: 'départemental : une structure d’un autre département',
        scopeFiltre: { codes: ['05'], type: 'departemental' },
        structureId: 3,
      },
      {
        attendu: false,
        intention: 'départemental sans département : aucune structure',
        scopeFiltre: { codes: [], type: 'departemental' },
        structureId: 2,
      },
      {
        attendu: true,
        intention: 'structure : sa structure',
        scopeFiltre: { id: 1, type: 'structure' },
        structureId: 1,
      },
      {
        attendu: false,
        intention: 'structure : une autre structure de son département',
        scopeFiltre: { id: 1, type: 'structure' },
        structureId: 4,
      },
      {
        attendu: true,
        intention: 'co-porteuse : sa structure hors des départements co-portés',
        scopeFiltre: { codesCoportes: ['05'], id: 1, type: 'structure_et_departements' },
        structureId: 1,
      },
      {
        attendu: true,
        intention: 'co-porteuse : une structure d’un département co-porté',
        scopeFiltre: { codesCoportes: ['05'], id: 1, type: 'structure_et_departements' },
        structureId: 2,
      },
      {
        attendu: false,
        intention: 'co-porteuse : une structure d’un département où elle est simple membre',
        scopeFiltre: { codesCoportes: ['05'], id: 1, type: 'structure_et_departements' },
        structureId: 3,
      },
      {
        attendu: true,
        intention: 'réseau : une structure rattachée',
        scopeFiltre: { id: 21, type: 'reseau' },
        structureId: 5,
      },
      {
        attendu: false,
        intention: 'réseau : une structure non rattachée',
        scopeFiltre: { id: 21, type: 'reseau' },
        structureId: 4,
      },
    ])('$intention → $attendu', async ({ attendu, scopeFiltre, structureId }) => {
      // GIVEN
      await creerUneStructure({ departementCode: '75', id: 1, nom: 'Ma structure' })
      await creerUneStructure({ departementCode: '05', id: 2, nom: 'Structure des Hautes-Alpes' })
      await creerUneStructure({ departementCode: '26', id: 3, nom: 'Structure de la Drôme' })
      await creerUneStructure({ departementCode: '75', id: 4, nom: 'Autre structure de Paris' })
      await creerUneStructure({ departementCode: '69', id: 5, nom: 'Structure du réseau' })
      await creerUneStructure({ deleted_at: epochTime, departementCode: '05', id: 6, nom: 'Structure supprimée' })
      await creerUnGroupement({ id: 21, nom: 'Réseau', type: 'grand_reseau' })
      await prisma.groupementStructureRecord.create({
        data: { groupementId: 21, origine: 'import', structureAdministrativeId: 5 },
      })

      // WHEN
      const estDansLaListe = await new PrismaListeStructuresLoader().estDansLaListe(structureId, scopeFiltre)

      // THEN
      expect(estDansLaListe).toBe(attendu)
    })
  })
})

async function creerUneAttestation(structureId: number, dateAttestation: Date): Promise<void> {
  await prisma.main_conum_labellisation.create({
    data: { date_attestation: dateAttestation, structure_id: structureId, utilisateur_id: 7 },
  })
}

async function creerUnPoste(structureId: number, etat: string): Promise<void> {
  await prisma.poste.create({
    data: {
      date_attribution: epochTime,
      date_rendu_poste: etat === 'rendu' ? epochTime : null,
      etat,
      poste_conum_id: structureId,
      structure_id: structureId,
    },
  })
}

function filtres(override: Partial<FiltresListeStructures>): FiltresListeStructures {
  return {
    pagination: { limite: 10, page: 1 },
    scopeFiltre: { type: 'national' },
    ...override,
  }
}

function ilYaDesMois(mois: number): Date {
  const date = new Date(Date.now())
  date.setMonth(date.getMonth() - mois)
  return date
}

function nomsDesStructures(readModel: Awaited<ReturnType<PrismaListeStructuresLoader['get']>>): Array<string> {
  if ('type' in readModel) {
    return []
  }
  return (readModel as ListeStructuresReadModel).structures.map((structure) => structure.nom)
}
