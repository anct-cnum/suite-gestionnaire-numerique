import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaStructuresARattacherLoader } from './PrismaStructuresARattacherLoader'
import { creerUnContact, creerUneStructure, creerUnGroupement } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '@/shared/testHelper'

// Identifiants et libellés propres à ce fichier, nettoyés explicitement (la recherche porte sur toute la table).
const LA_POSTE = 942_521
const CROIX_ROUGE_ARRAS = 942_501
const CROIX_ROUGE_PAS_DE_CALAIS = 942_502
const CENTRE_SOCIAL = 942_503
const ECOLE = 942_504
const SUPPRIMEE = 942_505
const CALEDONIE = 942_506
// Tri par pertinence (#2442, RG4) : un terme contenu au milieu d'un mot, comme « arras » dans « Castelsarrasin »
const NOM_EXACT = 942_507
const COMMUNE_EXACTE = 942_508
const COMMUNE_EN_DEBUT = 942_509
const NOM_EN_DEBUT_DE_MOT = 942_510
const TERME_AU_MILIEU_D_UN_MOT = 942_511
const STRUCTURES = [
  CROIX_ROUGE_ARRAS,
  CROIX_ROUGE_PAS_DE_CALAIS,
  CENTRE_SOCIAL,
  ECOLE,
  SUPPRIMEE,
  CALEDONIE,
  NOM_EXACT,
  COMMUNE_EXACTE,
  COMMUNE_EN_DEBUT,
  NOM_EN_DEBUT_DE_MOT,
  TERME_AU_MILIEU_D_UN_MOT,
]
const COMMUNES = ['Arrasville-2442', 'Sainte-Catherine-2442', 'Douaiville-2442', 'Berck2442', 'Berck2442-Plage']
const ASSOCIATION = { code: '9220', nom: 'Association déclarée' }

describe('recherche des structures à rattacher à un réseau', () => {
  beforeEach(async () => {
    await prisma.categories_juridiques.createMany({ data: [{ ...ASSOCIATION, niveau: 3 }], skipDuplicates: true })
    await creerUnGroupement({ id: LA_POSTE, nom: 'La Poste de test 2442 recherche', type: 'grand_reseau' })
    const arras = await creerUneAdresse('Arrasville-2442', '62041', '62000', 'RUE DES CROIX')
    const sainteCatherine = await creerUneAdresse('Sainte-Catherine-2442', '62746', '62223', 'RTE DE LENS', 172, 'B')
    const douai = await creerUneAdresse('Douaiville-2442', '59178', '59500', 'PLACE')
    await creerUneStructure({
      adresse_id: arras,
      categorie_juridique: ASSOCIATION.code,
      denomination_antenne: 'Croix-Rouge française 2442 · Unité locale d’Arras',
      id: CROIX_ROUGE_ARRAS,
      nom: 'CROIX ROUGE FRANCAISE',
      siret: '77567227201234',
    })
    await creerUneStructure({
      adresse_id: sainteCatherine,
      categorie_juridique: ASSOCIATION.code,
      denomination_antenne: 'Croix-Rouge française 2442 · Délégation du Pas-de-Calais',
      id: CROIX_ROUGE_PAS_DE_CALAIS,
      nom: 'CROIX ROUGE FRANCAISE',
      siret: '79227291600034',
    })
    await creerUneStructure({ adresse_id: douai, id: CENTRE_SOCIAL, nom: 'Centre social La Croix-Blanche 2442' })
    await creerUneStructure({ id: ECOLE, nom: 'École du numérique 2442' })
    await creerUneStructure({ deleted_at: epochTime, id: SUPPRIMEE, nom: 'Croix supprimée 2442' })
    await creerUneStructure({ id: CALEDONIE, nom: 'Association calédonienne 2442', ridet: '1234567', siret: null })
  })

  afterEach(async () => {
    await prisma.groupementStructureRecord.deleteMany({ where: { structureAdministrativeId: { in: STRUCTURES } } })
    await prisma.contact_structure_administrative.deleteMany({
      where: { structure_administrative_id: { in: STRUCTURES } },
    })
    await prisma.main_contact.deleteMany({ where: { email: { endsWith: '@test-2442.example.com' } } })
    await prisma.main_structure_administrative.deleteMany({ where: { id: { in: STRUCTURES } } })
    await prisma.adresse.deleteMany({ where: { nom_commune: { in: COMMUNES } } })
    await prisma.groupementRecord.deleteMany({ where: { id: LA_POSTE } })
  })

  it('trouve une structure par son nom, sans tenir compte des majuscules ni des accents', async () => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('ecole DU NUMERIQUE 2442', 10)

    // THEN
    expect(structures.map(({ id }) => id)).toStrictEqual([ECOLE])
  })

  it('trouve les structures par leur nom ou leur commune, triées par nom', async () => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('croix', 10)

    // THEN
    expect(structures.map(({ id }) => id).filter((id) => STRUCTURES.includes(id))).toStrictEqual([
      CENTRE_SOCIAL,
      CROIX_ROUGE_PAS_DE_CALAIS,
      CROIX_ROUGE_ARRAS,
    ])
  })

  it('trouve les structures par leur commune, tirets et espaces confondus', async () => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('sainte catherine 2442', 10)

    // THEN
    expect(structures.map(({ id }) => id)).toStrictEqual([CROIX_ROUGE_PAS_DE_CALAIS])
  })

  it.each([
    { intention: 'saisi avec des espaces', terme: '792 272 916 00034' },
    { intention: 'saisi sans espace', terme: '79227291600034' },
    { intention: 'réduit au SIREN', terme: '792272916' },
  ])('trouve une structure par son SIRET $intention', async ({ terme }) => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher(terme, 10)

    // THEN
    expect(structures.map(({ id }) => id)).toStrictEqual([CROIX_ROUGE_PAS_DE_CALAIS])
  })

  it('trouve une structure de Nouvelle-Calédonie par son RIDET', async () => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('1234567', 10)

    // THEN
    expect(structures).toStrictEqual([
      {
        adresse: null,
        contactReferent: null,
        id: CALEDONIE,
        nom: 'Association calédonienne 2442',
        reseauActif: null,
        ridet: '1234567',
        siret: null,
        typologie: null,
      },
    ])
  })

  it('place la correspondance exacte du SIRET en premier, puis celle du nom', async () => {
    // GIVEN
    await prisma.main_structure_administrative.update({
      data: { denomination_antenne: '79227291600034' },
      where: { id: CENTRE_SOCIAL },
    })

    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('79227291600034', 10)

    // THEN
    expect(structures.map(({ id }) => id)).toStrictEqual([CROIX_ROUGE_PAS_DE_CALAIS, CENTRE_SOCIAL])
  })

  it('trie par pertinence : nom exact, commune exacte, nom ou commune commençant un mot par le terme, puis le reste', async () => {
    // GIVEN
    const berck = await creerUneAdresse('Berck2442', '62108', '62600', 'RUE DU PHARE')
    const berckPlage = await creerUneAdresse('Berck2442-Plage', '62108', '62600', 'DIGUE')
    await creerUneStructure({ id: TERME_AU_MILIEU_D_UN_MOT, nom: 'Auberck2442ville' })
    await creerUneStructure({ id: NOM_EN_DEBUT_DE_MOT, nom: 'Ville de Berck2442-sur-Mer' })
    await creerUneStructure({ adresse_id: berckPlage, id: COMMUNE_EN_DEBUT, nom: 'Espace numérique 2442' })
    await creerUneStructure({ adresse_id: berck, id: COMMUNE_EXACTE, nom: 'Médiathèque 2442' })
    await creerUneStructure({ id: NOM_EXACT, nom: 'BERCK2442' })

    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('berck2442', 10)

    // THEN
    expect(structures.map(({ id }) => id)).toStrictEqual([
      NOM_EXACT,
      COMMUNE_EXACTE,
      COMMUNE_EN_DEBUT,
      NOM_EN_DEBUT_DE_MOT,
      TERME_AU_MILIEU_D_UN_MOT,
    ])
  })

  it('ne trouve ni les structures supprimées, ni tout le monde avec un caractère joker', async () => {
    // WHEN
    const supprimees = await new PrismaStructuresARattacherLoader().rechercher('croix supprimee 2442', 10)
    const jokers = await new PrismaStructuresARattacherLoader().rechercher('%%%', 10)

    // THEN
    expect(supprimees).toStrictEqual([])
    expect(jokers).toStrictEqual([])
  })

  it('renvoie au plus le nombre de structures demandé', async () => {
    // WHEN
    const structures = await new PrismaStructuresARattacherLoader().rechercher('2442', 2)

    // THEN
    expect(structures).toHaveLength(2)
  })

  it('lit le récapitulatif : adresse, typologie, contact référent et réseau actif', async () => {
    // GIVEN
    const autre = await creerUnContact({
      email: 'autre@test-2442.example.com',
      est_referent_fne: false,
      fonction: 'Bénévole',
      nom: 'Aaron',
      prenom: 'Anne',
    })
    const referent = await creerUnContact({
      email: 'referent@test-2442.example.com',
      est_referent_fne: true,
      fonction: 'Directeur',
      nom: 'Durand',
      prenom: 'Didier',
    })
    await prisma.contact_structure_administrative.createMany({
      data: [
        { contact_id: autre, structure_administrative_id: CROIX_ROUGE_PAS_DE_CALAIS },
        { contact_id: referent, structure_administrative_id: CROIX_ROUGE_PAS_DE_CALAIS },
      ],
    })
    await prisma.groupementStructureRecord.createMany({
      data: [
        { groupementId: LA_POSTE, origine: 'import', structureAdministrativeId: CROIX_ROUGE_PAS_DE_CALAIS },
        { detacheLe: epochTime, groupementId: LA_POSTE, origine: 'import', structureAdministrativeId: ECOLE },
      ],
    })

    // WHEN
    const [croixRouge] = await new PrismaStructuresARattacherLoader().rechercher('79227291600034', 10)
    const [ecole] = await new PrismaStructuresARattacherLoader().rechercher('ecole du numerique 2442', 10)

    // THEN
    expect(croixRouge).toStrictEqual({
      adresse: { codePostal: '62223', commune: 'Sainte-Catherine-2442', departement: '62', voie: '172 B RTE DE LENS' },
      contactReferent: {
        email: 'referent@test-2442.example.com',
        fonction: 'Directeur',
        nom: 'Durand',
        prenom: 'Didier',
      },
      id: CROIX_ROUGE_PAS_DE_CALAIS,
      nom: 'Croix-Rouge française 2442 · Délégation du Pas-de-Calais',
      reseauActif: LA_POSTE,
      ridet: null,
      siret: '79227291600034',
      typologie: 'Association déclarée',
    })
    expect(ecole.reseauActif).toBeNull()
  })
})

async function creerUneAdresse(
  commune: string,
  codeInsee: string,
  codePostal: string,
  nomVoie: string,
  numeroVoie?: number,
  repetition?: string
): Promise<number> {
  const adresse = await prisma.adresse.create({
    data: {
      code_insee: codeInsee,
      code_postal: codePostal,
      nom_commune: commune,
      nom_voie: nomVoie,
      numero_voie: numeroVoie,
      repetition,
    },
  })
  return adresse.id
}
