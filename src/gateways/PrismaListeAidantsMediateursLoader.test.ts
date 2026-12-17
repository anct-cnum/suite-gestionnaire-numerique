import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaListeAidantsMediateursLoader } from './PrismaListeAidantsMediateursLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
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

type NomAidant = 'Bernard' | 'Durand' | 'Martin' | 'Petit' | 'Roux'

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
