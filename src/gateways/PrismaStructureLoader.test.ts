import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaStructureLoader } from './PrismaStructureLoader'
import {
  creerUnContact,
  creerUnDepartement,
  creerUneGouvernance,
  creerUneRegion,
  creerUneStructure,
  creerUnMembre,
} from './testHelper'
import prisma from '../../prisma/prismaClient'
import { epochTime } from '../shared/testHelper'

describe('structures loader', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  describe('étant donné des structures existantes, quand elles sont recherchées par leur nom', () => {
    it.each([
      {
        expected: [
          {
            commune: 'NOISY-LE-GRAND',
            isFne: false,
            isMembre: false,
            nom: 'GRAND PARIS GRAND EST',
            uid: '416',
          },
        ],
        intention: 'la correspondance se fait par inclusion du terme de la recherche',
        match: 'GRAND',
      },
      {
        expected: [
          {
            commune: 'NOISY-LE-GRAND',
            isFne: false,
            isMembre: false,
            nom: 'GRAND PARIS GRAND EST',
            uid: '416',
          },
        ],
        intention: 'la casse est ignorée',
        match: 'grand',
      },
      {
        expected: [
          {
            commune: 'NOISY-LE-GRAND',
            isFne: false,
            isMembre: false,
            nom: 'GRAND PARIS GRAND EST',
            uid: '416',
          },
          {
            commune: 'GRASSE',
            isFne: false,
            isMembre: false,
            nom: 'TETRIS',
            uid: '14',
          },
        ],
        intention: 'la liste structures trouvées est triée par ordre alphabétique sur le nom',
        match: 'ris',
      },
      {
        expected: [],
        intention: "aucune structure n'est trouvée s'il n'y a aucune correspondance",
        match: 'Solidarnum',
      },
    ])('alors $intention', async ({ expected, match }) => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures(match)

      // THEN
      expect(structureReadModel).toStrictEqual(expected)
    })

    it('et un département, alors seules les structures appartenant à ce département sont remontées', async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structuresByDepartement('ris', '06')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'GRASSE',
          isFne: false,
          isMembre: false,
          nom: 'TETRIS',
          uid: '14',
        },
      ])
    })

    it('et une région, alors seules les structures appartenant à un département appartenant à cette région sont remontées', async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structuresByRegion('ris', '93')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'GRASSE',
          isFne: false,
          isMembre: false,
          nom: 'TETRIS',
          uid: '14',
        },
      ])
    })
  })

  describe('recherche par identifiant', () => {
    it('trouve une structure par son identifiant quand la recherche est entierement numerique', async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('416')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'NOISY-LE-GRAND',
          isFne: false,
          isMembre: false,
          nom: 'GRAND PARIS GRAND EST',
          uid: '416',
        },
      ])
    })

    it('ne trouve aucune structure quand aucun identifiant ne correspond', async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('99999')

      // THEN
      expect(structureReadModel).toStrictEqual([])
    })

    it("et un département, alors la structure n'est remontée que si elle appartient à ce département", async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const dansLeDepartement = await new PrismaStructureLoader().structuresByDepartement('14', '06')
      const horsDepartement = await new PrismaStructureLoader().structuresByDepartement('14', '93')

      // THEN
      expect(dansLeDepartement).toStrictEqual([
        {
          commune: 'GRASSE',
          isFne: false,
          isMembre: false,
          nom: 'TETRIS',
          uid: '14',
        },
      ])
      expect(horsDepartement).toStrictEqual([])
    })

    it("et une région, alors la structure n'est remontée que si elle appartient à un département de cette région", async () => {
      // GIVEN
      await createStructures()

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structuresByRegion('14', '93')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'GRASSE',
          isFne: false,
          isMembre: false,
          nom: 'TETRIS',
          uid: '14',
        },
      ])
    })

    it('exclut les structures supprimées (soft-delete) de la recherche par identifiant', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        deleted_at: epochTime,
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('100')

      // THEN
      expect(structureReadModel).toStrictEqual([])
    })
  })

  describe('recherche flexible avec trigrams et unaccent', () => {
    it('trouve une structure avec des mots non contigus', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('conseil aube')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'TROYES',
          isFne: false,
          isMembre: false,
          nom: "Conseil départemental de l'Aube",
          uid: '100',
        },
      ])
    })

    it('trouve une structure malgré une faute de frappe grâce aux trigrams', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN - "aude" au lieu de "aube"
      const structureReadModel = await new PrismaStructureLoader().structures('conseil aude')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'TROYES',
          isFne: false,
          isMembre: false,
          nom: "Conseil départemental de l'Aube",
          uid: '100',
        },
      ])
    })

    it('trouve une structure sans accent dans la recherche', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN - "departemental" sans accent
      const structureReadModel = await new PrismaStructureLoader().structures('departemental')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'TROYES',
          isFne: false,
          isMembre: false,
          nom: "Conseil départemental de l'Aube",
          uid: '100',
        },
      ])
    })

    it('retourne un tableau vide si la recherche est vide', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('   ')

      // THEN
      expect(structureReadModel).toStrictEqual([])
    })

    it("indique si une structure est membre d'une gouvernance sans être FNE quand le membre n'est pas confirmé", async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })
      await creerUneGouvernance({ departementCode: '10' })
      await creerUnMembre({
        gouvernanceDepartementCode: '10',
        id: 'membre-100',
        statut: 'candidat',
        structureId: 100,
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('conseil aube')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'TROYES',
          isFne: false,
          isMembre: true,
          nom: "Conseil départemental de l'Aube",
          uid: '100',
        },
      ])
    })

    it('indique si une structure est FNE quand elle a un membre confirmé', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })
      await creerUneGouvernance({ departementCode: '10' })
      await creerUnMembre({
        gouvernanceDepartementCode: '10',
        id: 'membre-100',
        statut: 'confirme',
        structureId: 100,
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('conseil aube')

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'TROYES',
          isFne: true,
          isMembre: true,
          nom: "Conseil départemental de l'Aube",
          uid: '100',
        },
      ])
    })

    it('trouve une structure dont le nom contient des caractères spéciaux dans la recherche', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '36', nom: 'Indre' })
      await creerUneStructure({
        commune: 'CHATEAUROUX',
        departementCode: '36',
        id: 200,
        nom: "LIGUE DE L'ENSEIGNEMENT - FEDERATION DEPARTEMENTALE DE L'INDRE",
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures(
        "LIGUE DE L'ENSEIGNEMENT - FEDERATION DEPARTEMENTALE DE L'INDRE"
      )

      // THEN
      expect(structureReadModel).toStrictEqual([
        {
          commune: 'CHATEAUROUX',
          isFne: false,
          isMembre: false,
          nom: "LIGUE DE L'ENSEIGNEMENT - FEDERATION DEPARTEMENTALE DE L'INDRE",
          uid: '200',
        },
      ])
    })

    it('exclut les structures supprimées (soft-delete) des résultats de recherche', async () => {
      // GIVEN
      await creerUneRegion()
      await creerUnDepartement({ code: '10', nom: 'Aube' })
      await creerUneStructure({
        commune: 'TROYES',
        deleted_at: epochTime,
        departementCode: '10',
        id: 100,
        nom: "Conseil départemental de l'Aube",
      })

      // WHEN
      const structureReadModel = await new PrismaStructureLoader().structures('conseil aube')

      // THEN
      expect(structureReadModel).toStrictEqual([])
    })
  })

  describe('contacts existants d’une structure retrouvée par son SIRET', () => {
    it('donne la structure et ses contacts', async () => {
      // GIVEN
      await creerUneStructure({ id: 244631, siret: '24463100000011' })
      await creerUneStructure({ id: 244632, siret: '24463200000011' })
      const premierContact = await creerUnContact({ email: 'lea.durand@example.com', nom: 'Durand', prenom: 'Léa' })
      const secondContact = await creerUnContact({ email: 'paul.martin@example.com', nom: 'Martin', prenom: 'Paul' })
      const contactDUneAutreStructure = await creerUnContact()
      await prisma.contact_structure_administrative.createMany({
        data: [
          { contact_id: secondContact, structure_administrative_id: 244631 },
          { contact_id: premierContact, structure_administrative_id: 244631 },
          { contact_id: contactDUneAutreStructure, structure_administrative_id: 244632 },
        ],
      })

      // WHEN
      const contactsExistants = await new PrismaStructureLoader().contactsExistantsParSiret('24463100000011')

      // THEN
      expect(contactsExistants).toStrictEqual({
        contacts: [
          { email: 'lea.durand@example.com', fonction: 'Directeur', id: premierContact, nom: 'Durand', prenom: 'Léa' },
          { email: 'paul.martin@example.com', fonction: 'Directeur', id: secondContact, nom: 'Martin', prenom: 'Paul' },
        ],
        structureId: 244631,
      })
    })

    it('retient toujours la structure de plus petit identifiant quand plusieurs portent le même SIRET', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'Autre structure', id: 244632, siret: '24463200000011' })
      await creerUneStructure({ denomination_antenne: 'Antenne A', id: 244634, siret: '24463300000011' })
      await creerUneStructure({ denomination_antenne: 'Antenne B', id: 244633, siret: '24463300000011' })

      // WHEN
      const contactsExistants = await new PrismaStructureLoader().contactsExistantsParSiret('24463300000011')

      // THEN
      expect(contactsExistants?.structureId).toBe(244633)
    })

    it('ne donne rien quand aucune structure ne porte ce SIRET', async () => {
      // WHEN
      const contactsExistants = await new PrismaStructureLoader().contactsExistantsParSiret('99999999999999')

      // THEN
      expect(contactsExistants).toBeNull()
    })
  })
})

async function createStructures(): Promise<void> {
  await creerUneRegion()
  await creerUneRegion({ code: '93', nom: "Provence-Alpes-Côte d'Azur" })
  await creerUnDepartement({ code: '06', nom: 'Alpes-Maritimes', regionCode: '93' })
  await creerUnDepartement({ code: '93', nom: 'Seine-Saint-Denis' })
  await creerUneStructure({ commune: 'GRASSE', departementCode: '06', id: 14, nom: 'TETRIS' })
  await creerUneStructure({ commune: 'NOISY-LE-GRAND', departementCode: '93', id: 416, nom: 'GRAND PARIS GRAND EST' })
}
