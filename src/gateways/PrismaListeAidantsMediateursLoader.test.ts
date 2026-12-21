import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaListeAidantsMediateursLoader } from './PrismaListeAidantsMediateursLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'
import { FiltreGeographique } from '@/use-cases/queries/RecupererListeAidantsMediateurs'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Filtre géographique recoupé avec le scope (#2372 RG8) : la requête est valide pour chaque combinaison
// (le loader renvoie un ErrorReadModel en cas d'échec SQL).
describe('liste des aidants et médiateurs loader : filtre géographique recoupé avec le scope', () => {
  it.each<Readonly<{ geographique: FiltreGeographique; scopeFiltre: ScopeFiltre }>>([
    { geographique: { code: '75', type: 'departement' }, scopeFiltre: { id: 21, type: 'reseau' } },
    { geographique: { code: '246900575', type: 'epci' }, scopeFiltre: { id: 21, type: 'reseau' } },
    { geographique: { code: '75', type: 'departement' }, scopeFiltre: { id: 7, type: 'structure' } },
    { geographique: { code: '69', type: 'departement' }, scopeFiltre: { codes: ['69'], type: 'departemental' } },
  ])('en scope $scopeFiltre.type avec un filtre $geographique.type', async ({ geographique, scopeFiltre }) => {
    // WHEN
    const readModel = await new PrismaListeAidantsMediateursLoader().get({
      anciens: true,
      geographique,
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect(readModel).not.toHaveProperty('type', 'error')
  })
})

describe('liste des aidants et médiateurs loader : périmètre d’une structure co-porteuse', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('voit les aidants de sa structure et ceux des départements co-portés, pas ceux d’un département où elle est simple membre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure co-portée' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnMediateur('Martin', 244601)
    await creerUnMediateur('Bernard', 244602)
    await creerUnMediateur('Petit', 244603)
    const filtres = {
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    } as const

    // WHEN
    const liste = await new PrismaListeAidantsMediateursLoader().get(filtres)
    const listeAvecFiltreDepartement = await new PrismaListeAidantsMediateursLoader().get({
      ...filtres,
      geographique: { code: '26', type: 'departement' },
    })
    const export_ = await new PrismaListeAidantsMediateursLoader().getForExport(filtres)

    // THEN
    expect(nomsDesAidants(liste)).toStrictEqual(['Bernard', 'Martin'])
    expect(nomsDesAidants(listeAvecFiltreDepartement)).toStrictEqual([])
    expect(
      'type' in export_ ? [] : export_.map((aidant) => aidant.nom).sort((nomA, nomB) => nomA.localeCompare(nomB, 'fr'))
    ).toStrictEqual(['Bernard', 'Martin'])
  })
})

// Un filtre géographique ne fait jamais sortir de son périmètre (#2372 RG8).
describe('liste des aidants et médiateurs loader : filtre département recoupé avec le périmètre', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it.each<
    Readonly<{ attendus: ReadonlyArray<string>; departement: string; intention: string; scopeFiltre: ScopeFiltre }>
  >([
    {
      attendus: ['Bernard'],
      departement: '05',
      intention: 'départemental : son département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      attendus: [],
      departement: '26',
      intention: 'départemental : un autre département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      attendus: [],
      departement: '05',
      intention: 'structure : le département d’une autre structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      attendus: ['Bernard'],
      departement: '05',
      intention: 'co-porteuse : un département co-porté',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
  ])('$intention → $attendus', async ({ attendus, departement, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure des Hautes-Alpes' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    await creerUnMediateur('Martin', 244601)
    await creerUnMediateur('Bernard', 244602)
    await creerUnMediateur('Petit', 244603)

    // WHEN
    const liste = await new PrismaListeAidantsMediateursLoader().get({
      geographique: { code: departement, type: 'departement' },
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect(nomsDesAidants(liste)).toStrictEqual(attendus)
  })
})

// Lire la fiche d'un aidant = le trouver dans sa liste, anciens compris : même périmètre que la liste (MIN-ADR-009).
describe('liste des aidants et médiateurs loader : aidant dans la liste', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it.each<Readonly<{ aidant: NomAidant; attendu: boolean; intention: string; scopeFiltre: ScopeFiltre }>>([
    { aidant: 'Martin', attendu: true, intention: 'national : un aidant', scopeFiltre: { type: 'national' } },
    {
      aidant: 'Bernard',
      attendu: true,
      intention: 'départemental : un aidant d’une structure du département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      aidant: 'Petit',
      attendu: false,
      intention: 'départemental : un aidant d’un autre département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      aidant: 'Bernard',
      attendu: false,
      intention: 'départemental sans département : aucun aidant',
      scopeFiltre: { codes: [], type: 'departemental' },
    },
    {
      aidant: 'Martin',
      attendu: true,
      intention: 'structure : un aidant de sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      aidant: 'Durand',
      attendu: true,
      intention: 'structure : un ancien aidant de sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      aidant: 'Roux',
      attendu: false,
      intention: 'structure : un aidant d’une autre structure de son département',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      aidant: 'Martin',
      attendu: true,
      intention: 'co-porteuse : un aidant de sa structure hors des départements co-portés',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      aidant: 'Bernard',
      attendu: true,
      intention: 'co-porteuse : un aidant d’un département co-porté',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      aidant: 'Petit',
      attendu: false,
      intention: 'co-porteuse : un aidant d’un département où elle est simple membre',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      aidant: 'Petit',
      attendu: true,
      intention: 'réseau : un aidant d’une structure rattachée',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
    {
      aidant: 'Bernard',
      attendu: false,
      intention: 'réseau : un aidant d’une structure non rattachée',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
  ])('$intention → $attendu', async ({ aidant, attendu, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '05', id: 244602, nom: 'Structure des Hautes-Alpes' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    await creerUneStructure({ departementCode: '75', id: 244604, nom: 'Autre structure de Paris' })
    await creerUnGroupement({ id: 244621, nom: 'Réseau', type: 'grand_reseau' })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 244621, origine: 'import', structureAdministrativeId: 244603 },
    })
    const aidants = {
      Bernard: await creerUnMediateur('Bernard', 244602),
      Durand: await creerUnAncienMediateur('Durand', { actuelle: 244603, ancienne: 244601 }),
      Martin: await creerUnMediateur('Martin', 244601),
      Petit: await creerUnMediateur('Petit', 244603),
      Roux: await creerUnMediateur('Roux', 244604),
    }

    // WHEN
    const estDansLaListe = await new PrismaListeAidantsMediateursLoader().estDansLaListe(aidants[aidant], scopeFiltre)

    // THEN
    expect(estDansLaListe).toBe(attendu)
  })
})

// « Afficher les anciens » : un ancien (plus aucun emploi en cours) apparaît dans le périmètre de chacun
// de ses anciens employeurs, même supprimé par la Coop, et une seule fois même s'il en a plusieurs.
describe('liste des aidants et médiateurs loader : anciens aidants et médiateurs', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it.each<
    Readonly<{
      anciens: boolean
      attendus: ReadonlyArray<string>
      geographique?: FiltreGeographique
      intention: string
      scopeFiltre: ScopeFiltre
    }>
  >([
    {
      anciens: false,
      attendus: ['Martin'],
      intention: 'départemental sans les anciens : l’ancien est masqué',
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    },
    {
      anciens: true,
      attendus: ['Cartel', 'Martin'],
      intention: 'départemental : le département d’un ancien employeur',
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    },
    {
      anciens: true,
      attendus: ['Cartel'],
      intention: 'départemental : le département d’un autre ancien employeur',
      scopeFiltre: { codes: ['38'], type: 'departemental' },
    },
    {
      anciens: true,
      attendus: [],
      intention: 'départemental : un département sans lien avec l’ancien',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      anciens: true,
      attendus: ['Cartel', 'Martin'],
      intention: 'national : une seule fois malgré deux anciens employeurs',
      scopeFiltre: { type: 'national' },
    },
    {
      anciens: true,
      attendus: ['Cartel', 'Martin'],
      geographique: { code: '84', type: 'region' },
      intention: 'national filtré sur la région des deux anciens employeurs : une seule fois',
      scopeFiltre: { type: 'national' },
    },
    {
      anciens: true,
      attendus: ['Cartel'],
      geographique: { code: '38', type: 'departement' },
      intention: 'national filtré sur le département d’un ancien employeur',
      scopeFiltre: { type: 'national' },
    },
    {
      anciens: true,
      attendus: ['Cartel'],
      intention: 'structure : son ancien employé',
      scopeFiltre: { id: 244605, type: 'structure' },
    },
    {
      anciens: true,
      attendus: [],
      geographique: { code: '26', type: 'departement' },
      intention: 'structure filtrée sur le département d’un autre ancien employeur',
      scopeFiltre: { id: 244605, type: 'structure' },
    },
    {
      anciens: true,
      attendus: ['Cartel', 'Martin'],
      intention: 'co-porteuse : un ancien d’un département co-porté',
      scopeFiltre: { codesCoportes: ['38'], id: 244603, type: 'structure_et_departements' },
    },
  ])('$intention → $attendus', async ({ anciens, attendus, geographique, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    await creerUneStructure({ departementCode: '38', id: 244605, nom: 'Structure de l’Isère' })
    await creerUnMediateur('Martin', 244603)
    await creerUnVraiAncienMediateur('Cartel', [244603, 244605])

    // WHEN
    const liste = await new PrismaListeAidantsMediateursLoader().get({
      anciens,
      geographique,
      pagination: { limite: 10, page: 1 },
      scopeFiltre,
    })

    // THEN
    expect(nomsDesAidants(liste)).toStrictEqual(attendus)
    expect('type' in liste ? undefined : liste.total).toBe(attendus.length)
    expect('type' in liste ? undefined : liste.totalActeursNumerique).toBe(attendus.length)
  })

  it('le bloc des aidants et médiateurs compte chaque personne du périmètre une fois, sans tenir compte de la recherche', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    const martinId = await creerUnMediateur('Martin', 244603)
    await prisma.formation.createMany({
      data: [
        { label: 'CCP1', personne_id: martinId },
        { label: 'CCP2', personne_id: martinId },
      ],
    })
    await creerUnVraiAncienMediateur('Cartel', [244603])

    // WHEN
    const liste = await new PrismaListeAidantsMediateursLoader().get({
      anciens: true,
      pagination: { limite: 10, page: 1 },
      recherche: 'Cartel',
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    })

    // THEN
    expect(nomsDesAidants(liste)).toStrictEqual(['Cartel'])
    expect('type' in liste ? undefined : liste.totalActeursNumerique).toBe(2)
  })

  it('un ancien médiateur garde son rôle de médiateur, à l’affichage comme au filtre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    await creerUnVraiAncienMediateur('Cartel', [244603])
    const filtres = {
      anciens: true,
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    } as const

    // WHEN
    const parMediateur = await new PrismaListeAidantsMediateursLoader().get({ ...filtres, roles: ['Médiateur'] })
    const parAidant = await new PrismaListeAidantsMediateursLoader().get({ ...filtres, roles: ['Aidant'] })

    // THEN
    expect('type' in parMediateur ? [] : parMediateur.aidants).toStrictEqual([
      expect.objectContaining({ estActif: false, nom: 'Cartel', role: ['Médiateur'] }),
    ])
    expect(nomsDesAidants(parAidant)).toStrictEqual([])
  })

  it('un ancien aidant reste un aidant, à l’affichage comme au filtre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    const personneId = await creerUnePersonne({ is_mediateur: false, nom: 'Leroy' })
    await creerUnePersonneAffectation({
      est_active: false,
      personne_id: personneId,
      source: 'aidants-connect',
      structure_id: 244603,
      type: 'structure_emploi',
    })
    const filtres = {
      anciens: true,
      pagination: { limite: 10, page: 1 },
      scopeFiltre: { codes: ['26'], type: 'departemental' },
    } as const

    // WHEN
    const parAidant = await new PrismaListeAidantsMediateursLoader().get({ ...filtres, roles: ['Aidant'] })
    const parMediateur = await new PrismaListeAidantsMediateursLoader().get({ ...filtres, roles: ['Médiateur'] })

    // THEN
    expect('type' in parAidant ? [] : parAidant.aidants).toStrictEqual([
      expect.objectContaining({ estActif: false, nom: 'Leroy', role: ['aidant'] }),
    ])
    expect(nomsDesAidants(parMediateur)).toStrictEqual([])
  })

  it('la fiche d’un ancien est lisible depuis le département d’un ancien employeur', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure de la Drôme' })
    const ancienId = await creerUnVraiAncienMediateur('Cartel', [244603])

    // WHEN
    const estDansLaListe = await new PrismaListeAidantsMediateursLoader().estDansLaListe(ancienId, {
      codes: ['26'],
      type: 'departemental',
    })

    // THEN
    expect(estDansLaListe).toBe(true)
  })
})

type NomAidant = 'Bernard' | 'Durand' | 'Martin' | 'Petit' | 'Roux'

// Ancien sans plus aucun emploi en cours, fiche supprimée par la Coop.
async function creerUnVraiAncienMediateur(nom: string, anciennesStructures: ReadonlyArray<number>): Promise<number> {
  const personneId = await creerUnePersonne({
    deleted_at: epochTime,
    deleted_by: ['coop'],
    is_mediateur: true,
    nom,
  })
  for (const structureId of anciennesStructures) {
    await creerUnePersonneAffectation({
      est_active: false,
      personne_id: personneId,
      structure_id: structureId,
      type: 'structure_emploi',
    })
  }
  return personneId
}

async function creerUnAncienMediateur(
  nom: string,
  structures: Readonly<{ actuelle: number; ancienne: number }>
): Promise<number> {
  const personneId = await creerUnMediateur(nom, structures.actuelle)
  await creerUnePersonneAffectation({
    est_active: false,
    personne_id: personneId,
    structure_id: structures.ancienne,
    type: 'structure_emploi',
  })
  return personneId
}

async function creerUnMediateur(nom: string, structureId: number): Promise<number> {
  const personneId = await creerUnePersonne({ is_mediateur: true, nom })
  await creerUnePersonneAffectation({ personne_id: personneId, structure_id: structureId, type: 'structure_emploi' })
  return personneId
}

function nomsDesAidants(readModel: Awaited<ReturnType<PrismaListeAidantsMediateursLoader['get']>>): Array<string> {
  return 'type' in readModel
    ? []
    : readModel.aidants.map((aidant) => aidant.nom).sort((nomA, nomB) => nomA.localeCompare(nomB, 'fr'))
}
