import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaStructureRepository } from './PrismaStructureRepository'
import { creerUnContact, creerUneStructure } from './testHelper'
import prisma from '../../prisma/prismaClient'
import { AdresseARattacher } from '@/use-cases/commands/shared/StructureRepository'

describe('prisma structure repository', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  describe('lire le nom d’une structure', () => {
    it('renvoie la denomination_antenne d’une structure existante', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'ville de Villiers sur Marne', id: 978 })

      // WHEN
      const nomActuel = await new PrismaStructureRepository().lireNomStructure(978)

      // THEN
      expect(nomActuel).toStrictEqual({ denominationAntenne: 'ville de Villiers sur Marne' })
    })

    it('renvoie null comme denomination_antenne pour une structure canonique', async () => {
      // GIVEN
      await creerUneStructure({ id: 978 })

      // WHEN
      const nomActuel = await new PrismaStructureRepository().lireNomStructure(978)

      // THEN
      expect(nomActuel).toStrictEqual({ denominationAntenne: null })
    })

    it('renvoie null quand la structure est introuvable', async () => {
      // WHEN
      const nomActuel = await new PrismaStructureRepository().lireNomStructure(424_242)

      // THEN
      expect(nomActuel).toBeNull()
    })
  })

  describe('retrouver une structure par son SIRET', () => {
    it('retient toujours la structure de plus petit identifiant quand plusieurs portent le même SIRET', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'Antenne A', id: 979, siret: '24463300000011' })
      await creerUneStructure({ denomination_antenne: 'Antenne B', id: 978, siret: '24463300000011' })

      // WHEN
      const structure = await new PrismaStructureRepository().getBySiret('24463300000011')

      // THEN
      expect(structure?.state.uid.value).toBe(978)
    })
  })

  describe('modifier le nom d’affichage', () => {
    it('remplace la denomination_antenne par le nom saisi', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'ville de Villiers sur Marne', id: 978 })

      // WHEN
      const succes = await new PrismaStructureRepository().modifierNom({
        denominationAntenne: 'Paris Est Marne et Bois',
        structureId: 978,
      })

      // THEN
      expect(succes).toBe(true)
      const structure = await prisma.main_structure_administrative.findUnique({ where: { id: 978 } })
      expect(structure?.denomination_antenne).toBe('Paris Est Marne et Bois')
    })

    it('met la denomination_antenne à null pour retomber sur le nom SIRENE', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'ville de Villiers sur Marne', id: 978 })

      // WHEN
      const succes = await new PrismaStructureRepository().modifierNom({ denominationAntenne: null, structureId: 978 })

      // THEN
      expect(succes).toBe(true)
      const structure = await prisma.main_structure_administrative.findUnique({ where: { id: 978 } })
      expect(structure?.denomination_antenne).toBeNull()
    })

    it('renvoie false quand le nom est déjà utilisé pour le même SIRET (contrainte d’unicité)', async () => {
      // GIVEN
      await creerUneStructure({ denomination_antenne: 'Antenne A', id: 1, siret: '12345678901234' })
      await creerUneStructure({ denomination_antenne: 'Antenne B', id: 2, siret: '12345678901234' })

      // WHEN
      const succes = await new PrismaStructureRepository().modifierNom({
        denominationAntenne: 'Antenne A',
        structureId: 2,
      })

      // THEN
      expect(succes).toBe(false)
    })
  })

  describe('rattacher une adresse', () => {
    it('crée une nouvelle adresse et re-pointe la structure dessus', async () => {
      // GIVEN
      await creerUneStructure({ id: 978 })

      // WHEN
      await new PrismaStructureRepository().rattacherAdresse(978, adresseARattacher())

      // THEN
      const structure = await prisma.main_structure_administrative.findUnique({
        include: { adresse: true },
        where: { id: 978 },
      })
      expect(structure?.adresse?.clef_interop).toBe('94017_aaaa')
      expect(structure?.adresse?.nom_commune).toBe('Champigny-sur-Marne')
    })

    it('réutilise une adresse existante de même clef_interop (pas de doublon)', async () => {
      // GIVEN
      await creerUneStructure({ id: 978 })
      await new PrismaStructureRepository().rattacherAdresse(978, adresseARattacher())
      const premiere = await prisma.main_structure_administrative.findUnique({ where: { id: 978 } })

      // WHEN
      await creerUneStructure({ id: 979, siret: '99999999999999' })
      await new PrismaStructureRepository().rattacherAdresse(979, adresseARattacher())
      const seconde = await prisma.main_structure_administrative.findUnique({ where: { id: 979 } })

      // THEN
      expect(seconde?.adresse_id).toBe(premiere?.adresse_id)
      await expect(prisma.adresse.count({ where: { clef_interop: '94017_aaaa' } })).resolves.toBe(1)
    })
  })

  describe('mettre à jour depuis les données officielles de l’entreprise', () => {
    it.each([
      {
        attendu: '84.11Y',
        codeActivitePrincipale: '84.11Y',
        intention: 'remplace le code d’activité par celui de l’INSEE',
      },
      {
        attendu: '88.99B',
        codeActivitePrincipale: null,
        intention: 'conserve le code d’activité quand l’INSEE n’en fournit pas',
      },
    ])('$intention', async ({ attendu, codeActivitePrincipale }) => {
      // GIVEN (une seule requête : un upsert Prisma ouvrirait sa propre transaction et validerait celle du test)
      await prisma.$executeRaw`
        INSERT INTO reference.categories_juridiques (code, niveau, nom) VALUES ('9220', 3, 'Catégorie de test')
        ON CONFLICT (code) DO NOTHING
      `
      await creerUneStructure({ code_activite_principale: '88.99B', id: 978 })

      // WHEN
      await new PrismaStructureRepository().mettreAJourDepuisEntreprise(
        978,
        {
          categorieJuridique: '9220',
          codeActivitePrincipale,
          denominationSirene: 'Emmaus Connect',
          siret: '79227291600034',
        },
        adresseARattacher()
      )

      // THEN
      const structure = await prisma.main_structure_administrative.findUnique({ where: { id: 978 } })
      expect(structure?.code_activite_principale).toBe(attendu)
      expect(structure?.denomination_sirene).toBe('Emmaus Connect')
    })
  })

  describe('contacts d’une structure (écritures bornées par le rattachement contact ↔ structure)', () => {
    it('modifie un contact rattaché à la structure indiquée', async () => {
      // GIVEN
      const contactId = await creerUnContactRattache(978)

      // WHEN
      const estModifie = await new PrismaStructureRepository().modifierContact(978, contactId, {
        ...donneesContact,
        nom: 'Dupont',
      })

      // THEN
      expect(estModifie).toBe(true)
      const contact = await prisma.main_contact.findUniqueOrThrow({ where: { id: contactId } })
      expect(contact.nom).toBe('Dupont')
    })

    it('ne modifie pas un contact rattaché à une autre structure', async () => {
      // GIVEN
      const contactId = await creerUnContactRattache(978)
      await creerUneStructure({ id: 979 })

      // WHEN
      const estModifie = await new PrismaStructureRepository().modifierContact(979, contactId, {
        ...donneesContact,
        nom: 'Dupont',
      })

      // THEN
      expect(estModifie).toBe(false)
      const contact = await prisma.main_contact.findUniqueOrThrow({ where: { id: contactId } })
      expect(contact.nom).toBe('Tartempion')
    })

    it('supprime un contact rattaché à la structure indiquée, avec son rattachement', async () => {
      // GIVEN
      const contactId = await creerUnContactRattache(978)

      // WHEN
      const estSupprime = await new PrismaStructureRepository().supprimerContact(978, contactId)

      // THEN
      expect(estSupprime).toBe(true)
      await expect(prisma.main_contact.findUnique({ where: { id: contactId } })).resolves.toBeNull()
      await expect(prisma.contact_structure_administrative.count({ where: { contact_id: contactId } })).resolves.toBe(0)
    })

    it('ne supprime pas un contact rattaché à une autre structure', async () => {
      // GIVEN
      const contactId = await creerUnContactRattache(978)
      await creerUneStructure({ id: 979 })

      // WHEN
      const estSupprime = await new PrismaStructureRepository().supprimerContact(979, contactId)

      // THEN
      expect(estSupprime).toBe(false)
      await expect(prisma.main_contact.findUnique({ where: { id: contactId } })).resolves.not.toBeNull()
    })

    it('ajoute, modifie et supprime les contacts d’une structure en une seule mise à jour', async () => {
      // GIVEN
      const contactAModifierId = await creerUnContactRattache(978)
      const contactASupprimerId = await creerUnContact({ nom: 'Martin' })
      await prisma.contact_structure_administrative.create({
        data: { contact_id: contactASupprimerId, structure_administrative_id: 978 },
      })

      // WHEN
      await new PrismaStructureRepository().mettreAJourContacts(
        978,
        {
          aAjouter: [{ email: 'lea.durand@example.net', fonction: 'Chargée de mission', nom: 'Durand', prenom: 'Léa' }],
          aModifier: [
            {
              email: 'jean.dupont@example.net',
              fonction: 'Président',
              id: contactAModifierId,
              nom: 'Dupont',
              prenom: 'Jean',
            },
          ],
          aSupprimer: [contactASupprimerId],
        },
        prisma
      )

      // THEN
      const contactModifie = await prisma.main_contact.findUniqueOrThrow({ where: { id: contactAModifierId } })
      expect(contactModifie.nom).toBe('Dupont')
      expect(contactModifie.fonction).toBe('Président')
      await expect(prisma.main_contact.findUnique({ where: { id: contactASupprimerId } })).resolves.toBeNull()
      const contactsRattaches = await prisma.contact_structure_administrative.findMany({
        include: { contact: true },
        where: { structure_administrative_id: 978 },
      })
      expect(
        contactsRattaches.map(({ contact }) => contact.nom).toSorted((nomA, nomB) => nomA.localeCompare(nomB))
      ).toStrictEqual(['Dupont', 'Durand'])
      const contactAjoute = contactsRattaches.find(({ contact }) => contact.nom === 'Durand')
      expect(contactAjoute?.contact.est_referent_fne).toBe(true)
    })

    it('ne modifie ni ne supprime les contacts rattachés à une autre structure', async () => {
      // GIVEN
      const contactId = await creerUnContactRattache(978)
      await creerUneStructure({ id: 979 })

      // WHEN
      await new PrismaStructureRepository().mettreAJourContacts(
        979,
        {
          aAjouter: [],
          aModifier: [
            { email: 'jean.dupont@example.net', fonction: 'Président', id: contactId, nom: 'Dupont', prenom: 'Jean' },
          ],
          aSupprimer: [contactId],
        },
        prisma
      )

      // THEN
      const contact = await prisma.main_contact.findUniqueOrThrow({ where: { id: contactId } })
      expect(contact.nom).toBe('Tartempion')
    })
  })
})

function adresseARattacher(): AdresseARattacher {
  return {
    clefInterop: '94017_aaaa',
    codeBan: null,
    codeInsee: '94017',
    codePostal: '94500',
    latitude: 48.81,
    longitude: 2.51,
    nomCommune: 'Champigny-sur-Marne',
    nomVoie: 'Rue Louis Talamoni',
    numeroVoie: 14,
    repetition: null,
  }
}

const donneesContact = {
  email: 'michel.tartempion@example.net',
  estReferentFNE: false,
  fonction: 'Directeur',
  prenom: 'Michel',
  telephone: '',
}

async function creerUnContactRattache(structureId: number): Promise<number> {
  await creerUneStructure({ id: structureId })
  const contactId = await creerUnContact({ nom: 'Tartempion' })
  await prisma.contact_structure_administrative.create({
    data: { contact_id: contactId, structure_administrative_id: structureId },
  })
  return contactId
}
