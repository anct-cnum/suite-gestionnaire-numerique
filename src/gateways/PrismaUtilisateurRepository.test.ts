import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaUtilisateurRepository } from './PrismaUtilisateurRepository'
import {
  creerUnDepartement,
  creerUneRegion,
  creerUneStructure,
  creerUnGroupement,
  creerUnUtilisateur,
  utilisateurRecordFactory,
} from './testHelper'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { departementFactory, utilisateurFactory } from '@/domain/testHelper'
import { UtilisateurUid } from '@/domain/Utilisateur'
import { epochTime, epochTimePlusOneDay } from '@/shared/testHelper'

const uidUtilisateurValue = 1
const uidUtilisateur = new UtilisateurUid({
  email: 'martin.tartempion@example.net',
  value: uidUtilisateurValue,
})

describe('utilisateur repository', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  describe('recherche d’un utilisateur', () => {
    const repository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)

    it('l’utilisateur n’existe pas : erreur', async () => {
      // GIVEN
      const idInexistant = 2
      await creerUnUtilisateur({ id: idInexistant })

      // WHEN
      const result = repository.get(uidUtilisateurValue)

      // THEN
      await expect(result).rejects.toThrow('Utilisateur non trouvé')
    })

    it('l’utilisateur est supprimé : erreur', async () => {
      // GIVEN
      await creerUnUtilisateur({ id: uidUtilisateurValue, isSupprime: true })

      // WHEN
      const result = repository.get(uidUtilisateurValue)

      // THEN
      await expect(result).rejects.toThrow('Utilisateur non trouvé')
    })

    describe('l’utilisateur existe : les données utilisateur sont reçues', () => {
      const structureId = 10
      const departementCode = '75'
      const groupementId = 10
      const regionCode = '11'

      it.each([
        {
          createRecordWith: {
            departementCode,
            role: 'gestionnaire_departement' as const,
          },
          desc: 'pour un gestionnaire département : avec la référence au département',
          expected: {
            departement: {
              code: departementCode,
              codeRegion: regionCode,
              nom: 'Paris',
            },
            role: 'Gestionnaire département' as const,
          },
        },
        {
          createRecordWith: {
            regionCode,
            role: 'gestionnaire_region' as const,
          },
          desc: 'pour un gestionnaire région : avec la référence à la région',
          expected: {
            region: {
              code: regionCode,
              nom: 'Île-de-France',
            },
            role: 'Gestionnaire région' as const,
          },
        },
        {
          createRecordWith: {
            role: 'gestionnaire_structure' as const,
            structureId,
          },
          desc: 'pour un gestionnaire structure : avec la référence à la structure',
          expected: {
            role: 'Gestionnaire structure' as const,
            structureUid: structureId,
          },
        },
        {
          createRecordWith: {
            groupementId,
            role: 'gestionnaire_groupement' as const,
          },
          desc: 'pour un gestionnaire groupement : avec la référence au groupement',
          expected: {
            groupementUid: groupementId,
            role: 'Gestionnaire groupement' as const,
          },
        },
        {
          createRecordWith: {
            role: 'administrateur_dispositif' as const,
          },
          desc: 'pour un administrateur dispositif',
          expected: {
            organisation: 'Administrateur Dispositif lambda',
            role: 'Administrateur dispositif' as const,
          },
        },
      ])('$desc', async ({ createRecordWith, expected }) => {
        // GIVEN
        await creerUneRegion({ code: regionCode })
        await creerUnDepartement({ code: departementCode })
        await creerUnGroupement({ id: groupementId })
        await creerUneStructure({ id: structureId })
        await creerUnUtilisateur({ ...createRecordWith, id: uidUtilisateurValue })

        // WHEN
        const result = await repository.get(uidUtilisateurValue)

        // THEN
        expect(result.state).toStrictEqual(
          utilisateurFactory({
            uid: uidUtilisateur.state,
            ...expected,
          }).state
        )
      })

      it.each([
        {
          derniereConnexion: null,
          desc: 'un utilisateur ne s’étant jamais connecté est marqué inactif',
          expectedIsActive: false,
        },
        {
          derniereConnexion: epochTimePlusOneDay,
          desc: 'un utilisateur s’étant déjà connecté est marqué actif',
          expectedIsActive: true,
        },
      ])('$desc', async ({ derniereConnexion, expectedIsActive }) => {
        // GIVEN
        await creerUneRegion({ code: regionCode })
        await creerUnDepartement({ code: departementCode })
        await creerUnGroupement({ id: groupementId })
        await creerUneStructure({ id: structureId })
        await creerUnUtilisateur({ derniereConnexion, id: uidUtilisateurValue })

        // WHEN
        const result = await repository.get(uidUtilisateurValue)

        // THEN
        expect(result.state.isActive).toBe(expectedIsActive)
      })
    })
  })

  describe('suppression d’un utilisateur', () => {
    const idUtilisateurExistant = 1
    const idUtilisateurSupprime = 2
    const utilisateurExistant = {
      id: idUtilisateurExistant,
      ssoEmail: 'martin.tartempion@example.net',
      ssoId: 'userFooId',
    }
    const utilisateurSupprime = {
      id: idUtilisateurSupprime,
      isSupprime: true,
      ssoEmail: 'martin.tartempion@example.org',
      ssoId: 'adc38b16-b303-487e-b1c0-8d33bcb6d0e6',
    }

    it('compte existant, non préalablement supprimé : l’entrée est marquée comme supprimée', async () => {
      // GIVEN
      await creerUnUtilisateur(utilisateurExistant)
      await creerUnUtilisateur(utilisateurSupprime)

      // WHEN
      const result = await new PrismaUtilisateurRepository(prisma.utilisateurRecord).drop(
        utilisateurFactory({
          uid: { email: 'martin.tartempion@example.com', value: idUtilisateurExistant },
        })
      )

      // THEN
      expect(result).toBe(true)
      const utilisateurModifie = await prisma.utilisateurRecord.findUnique({
        where: { id: idUtilisateurExistant },
      })
      expect(utilisateurModifie).toStrictEqual({
        dateDeCreation: epochTime,
        departementCode: null,
        derniereConnexion: epochTime,
        emailDeContact: 'martin.tartempion@example.net',
        groupementId: null,
        id: idUtilisateurExistant,
        inviteLe: epochTime,
        isBetaTesteur: false,
        isSuperAdmin: false,
        isSupprime: true,
        nom: 'Tartempion',
        prenom: 'Martin',
        regionCode: null,
        role: 'gestionnaire_structure',
        ssoEmail: 'martin.tartempion@example.net',
        ssoId: 'userFooId',
        structureId: null,
        telephone: '0102030405',
      })
    })

    it('compte existant, préalablement supprimé : aucune écriture', async () => {
      // GIVEN
      await creerUnUtilisateur(utilisateurExistant)
      await creerUnUtilisateur(utilisateurSupprime)

      // WHEN
      const result = await new PrismaUtilisateurRepository(prisma.utilisateurRecord).drop(
        utilisateurFactory({
          uid: { email: 'martin.tartempion@example.com', value: idUtilisateurSupprime },
        })
      )

      // THEN
      expect(result).toBe(false)
      const utilisateurModifie = await prisma.utilisateurRecord.findUnique({
        where: { id: idUtilisateurExistant },
      })
      expect(utilisateurModifie?.isSupprime).toBe(false)
    })

    it('compte inexistant : aucune écriture', async () => {
      // GIVEN
      await creerUnUtilisateur(utilisateurSupprime)

      // WHEN
      const result = await new PrismaUtilisateurRepository(prisma.utilisateurRecord).drop(
        utilisateurFactory({
          uid: { email: 'martin.tartempion@example.com', value: idUtilisateurExistant },
        })
      )

      // THEN
      expect(result).toBe(false)
      const utilisateurModifie = await prisma.utilisateurRecord.findUnique({
        where: { id: idUtilisateurSupprime },
      })
      expect(utilisateurModifie?.isSupprime).toBe(true)
    })

    it('erreur inattendue : non gérée', async () => {
      // GIVEN
      const prismaClientKnownRequestErrorOnUpdateStub = {
        async update(): Promise<never> {
          return Promise.reject(new Prisma.PrismaClientKnownRequestError('', { clientVersion: '', code: 'P1000' }))
        },
      } as unknown as Prisma.UtilisateurRecordDelegate
      const prismaClientUnknownRequestErrorOnUpdateStub = {
        async update(): Promise<never> {
          return Promise.reject(new Error('error'))
        },
      } as unknown as Prisma.UtilisateurRecordDelegate

      // WHEN
      const unhandledKnownRequestError = new PrismaUtilisateurRepository(
        prismaClientKnownRequestErrorOnUpdateStub
      ).drop(
        utilisateurFactory({
          uid: { email: 'martin.tartempion@example.com', value: idUtilisateurExistant },
        })
      )

      const unhandledUnknownRequestError = new PrismaUtilisateurRepository(
        prismaClientUnknownRequestErrorOnUpdateStub
      ).drop(
        utilisateurFactory({
          uid: { email: 'martin.tartempion@example.com', value: idUtilisateurExistant },
        })
      )

      // THEN
      await expect(unhandledKnownRequestError).rejects.toMatchObject({ code: 'P1000' })
      await expect(unhandledUnknownRequestError).rejects.toStrictEqual(new Error('error'))
    })
  })

  describe('mise à jour d’un utilisateur', () => {
    it('changement du rôle, du nom, du prénom, de la date d’invitation, de la date de dernière connexion et de l’email', async () => {
      // GIVEN
      const date = epochTime
      await creerUnUtilisateur({ id: uidUtilisateurValue })

      // WHEN
      await new PrismaUtilisateurRepository(prisma.utilisateurRecord).update(
        utilisateurFactory({
          derniereConnexion: date,
          emailDeContact: 'martine.dugenoux@example.org',
          inviteLe: date,
          nom: 'Dugenoux',
          prenom: 'Martine',
          role: 'Gestionnaire structure',
          uid: { email: 'martine.dugenoux@example.org', value: uidUtilisateurValue },
        })
      )

      // THEN
      const updatedRecord = await prisma.utilisateurRecord.findUnique({
        where: {
          id: uidUtilisateurValue,
        },
      })
      expect(updatedRecord?.role).toBe('gestionnaire_structure')
      expect(updatedRecord?.nom).toBe('Dugenoux')
      expect(updatedRecord?.prenom).toBe('Martine')
      expect(updatedRecord?.emailDeContact).toBe('martine.dugenoux@example.org')
      expect(updatedRecord?.inviteLe).toStrictEqual(date)
      expect(updatedRecord?.derniereConnexion).toStrictEqual(date)
    })

    it('un gestionnaire de groupement sans groupement peut être modifié, son groupement reste vide', async () => {
      // GIVEN
      await creerUnUtilisateur({ id: uidUtilisateurValue, role: 'gestionnaire_groupement' })
      const repository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)
      const utilisateur = await repository.get(uidUtilisateurValue)

      // WHEN
      await repository.update(utilisateur)

      // THEN
      const record = await prisma.utilisateurRecord.findUnique({ where: { id: uidUtilisateurValue } })
      expect(record?.groupementId).toBeNull()
    })
  })

  describe('mise à jour du groupement d’un utilisateur', () => {
    it('change le groupementId de l’utilisateur', async () => {
      // GIVEN
      await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
      await creerUnUtilisateur({ id: uidUtilisateurValue })

      // WHEN
      await new PrismaUtilisateurRepository(prisma.utilisateurRecord).updateGroupement(uidUtilisateurValue, 21)

      // THEN
      const record = await prisma.utilisateurRecord.findUnique({ where: { id: uidUtilisateurValue } })
      expect(record?.groupementId).toBe(21)
    })
  })

  describe('mise à jour de la structure d’un utilisateur', () => {
    it('change le structureId de l’utilisateur', async () => {
      // GIVEN
      const nouvelleStructureId = 20
      await creerUneStructure({ id: nouvelleStructureId })
      await creerUnUtilisateur({ id: uidUtilisateurValue })

      // WHEN
      await new PrismaUtilisateurRepository(prisma.utilisateurRecord).updateStructure(
        uidUtilisateurValue,
        nouvelleStructureId
      )

      // THEN
      const updatedRecord = await prisma.utilisateurRecord.findUnique({
        where: { id: uidUtilisateurValue },
      })
      expect(updatedRecord?.structureId).toBe(nouvelleStructureId)
    })
  })

  describe('structure des gestionnaires région d’une région', () => {
    const repository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)

    beforeEach(async () => {
      await creerUneRegion({ code: '53' })
      await creerUneRegion({ code: '24' })
      await creerUneStructure({ id: 212 })
      await creerUneStructure({ id: 199 })
    })

    it('quand tous les gestionnaires région de la région partagent une structure, alors elle est renvoyée', async () => {
      // GIVEN
      await creerUnGestionnaireRegion(1, { regionCode: '53', structureId: 212 })
      await creerUnGestionnaireRegion(2, { regionCode: '53', structureId: 212 })
      await creerUnGestionnaireRegion(3, { regionCode: '53' })

      // WHEN
      const structureId = await repository.structureDesGestionnairesRegion('53')

      // THEN
      expect(structureId).toBe(212)
    })

    it('quand aucun gestionnaire région de la région n’a de structure, alors aucune n’est renvoyée', async () => {
      // GIVEN
      await creerUnGestionnaireRegion(1, { regionCode: '53' })

      // WHEN
      const structureId = await repository.structureDesGestionnairesRegion('53')

      // THEN
      expect(structureId).toBeNull()
    })

    it('les gestionnaires région supprimés, d’une autre région et les autres rôles sont ignorés', async () => {
      // GIVEN
      await creerUnGestionnaireRegion(1, { regionCode: '53', structureId: 212 })
      await creerUnGestionnaireRegion(2, { isSupprime: true, regionCode: '53', structureId: 199 })
      await creerUnGestionnaireRegion(3, { regionCode: '24', structureId: 199 })
      await creerUnGestionnaireRegion(4, { regionCode: '53', role: 'gestionnaire_structure', structureId: 199 })

      // WHEN
      const structureId = await repository.structureDesGestionnairesRegion('53')

      // THEN
      expect(structureId).toBe(212)
    })
  })

  describe('mise à jour du ssoId d’un utilisateur', () => {
    it('changement du ssoId à partir de l’email de connexion', async () => {
      // GIVEN
      await creerUnUtilisateur({
        id: uidUtilisateurValue,
        ssoEmail: 'martine.dugenoux@example.org',
        ssoId: 'martine.dugenoux@example.org',
      })

      // WHEN
      await new PrismaUtilisateurRepository(prisma.utilisateurRecord).updateSsoId(
        'Martine.Dugenoux@example.org',
        'nouveauSsoId'
      )

      // THEN
      const updatedRecord = await prisma.utilisateurRecord.findUnique({
        where: {
          id: uidUtilisateurValue,
        },
      })
      expect(updatedRecord?.ssoId).toBe('nouveauSsoId')
    })
  })

  describe('ajout d’un utilisateur', () => {
    const repository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)
    const structureId = 10
    const departementCode = '75'
    const groupementId = 10
    const regionCode = '11'

    it('dont l’email n’existe pas : insertion réussie avec l’email comme ssoId provisoire', async () => {
      // GIVEN
      await creerUneRegion({ code: regionCode })
      await creerUnDepartement({ code: departementCode })
      await creerUnGroupement({ id: groupementId })
      await creerUneStructure({ id: structureId })
      const utilisateur = utilisateurFactory({
        departement: departementFactory({ code: departementCode }).state,
        role: 'Gestionnaire département',
        uid: { email: 'martin.tartempion@example.net', value: uidUtilisateurValue },
      })

      // WHEN
      const resultatCreation = await repository.add(utilisateur)

      // THEN
      const createdRecord = await prisma.utilisateurRecord.findUnique({
        where: {
          ssoEmail: 'martin.tartempion@example.net',
        },
      })
      expect(resultatCreation).toBe(true)
      expect(createdRecord).toMatchObject(
        utilisateurRecordFactory({
          departementCode,
          derniereConnexion: null,
          role: 'gestionnaire_departement',
          ssoId: 'martin.tartempion@example.net',
          telephone: '',
        })
      )
    })

    it('qui existe déjà par son ssoEmail : il est réactivé', async () => {
      // GIVEN
      await creerUneStructure({ id: structureId })
      await creerUnUtilisateur({ isSupprime: true, ssoEmail: 'martin.tartempion@example.net' })
      const utilisateur = utilisateurFactory({
        structureUid: structureId,
        uid: { email: 'martin.tartempion@example.net', value: uidUtilisateurValue },
      })

      // WHEN
      const resultatReactivation = await repository.add(utilisateur)

      // THEN
      expect(resultatReactivation).toBe(true)
    })

    it('qui existe déjà par son ssoEmail mais avec une nouvelle structure : la nouvelle structure est prise en compte', async () => {
      // GIVEN
      const ancienneStructureId = 10
      const nouvelleStructureId = 20
      await creerUneStructure({ id: ancienneStructureId })
      await creerUneStructure({ id: nouvelleStructureId })
      await creerUnUtilisateur({
        isSupprime: true,
        nom: 'AncienNom',
        prenom: 'AncienPrenom',
        ssoEmail: 'martin.tartempion@example.net',
        structureId: ancienneStructureId,
      })
      const utilisateur = utilisateurFactory({
        nom: 'NouveauNom',
        prenom: 'NouveauPrenom',
        structureUid: nouvelleStructureId,
        uid: { email: 'martin.tartempion@example.net', value: uidUtilisateurValue },
      })

      // WHEN
      const resultatReactivation = await repository.add(utilisateur)

      // THEN
      const record = await prisma.utilisateurRecord.findUnique({
        where: { ssoEmail: 'martin.tartempion@example.net' },
      })
      expect(resultatReactivation).toBe(true)
      expect(record).toMatchObject(
        utilisateurRecordFactory({
          nom: 'NouveauNom',
          prenom: 'NouveauPrenom',
          ssoId: 'userFooId',
          structureId: nouvelleStructureId,
        })
      )
    })
  })
})

async function creerUnGestionnaireRegion(
  id: number,
  override: Partial<Prisma.UtilisateurRecordUncheckedCreateInput>
): Promise<void> {
  await creerUnUtilisateur({
    id,
    role: 'gestionnaire_region',
    ssoEmail: `gestionnaire.region${id}@example.net`,
    ssoId: `gestionnaireRegion${id}`,
    ...override,
  })
}
