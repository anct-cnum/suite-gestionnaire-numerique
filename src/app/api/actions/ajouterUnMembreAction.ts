'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import { peutLireLaStructure } from './shared/peutLireLaStructure'
import prisma from '../../../../prisma/prismaClient'
import { ApiBanGeocodingGateway } from '@/gateways/apiBan/ApiBanGeocodingGateway'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGouvernanceRepository } from '@/gateways/PrismaGouvernanceRepository'
import { PrismaMembreRepository } from '@/gateways/PrismaMembreRepository'
import { PrismaStructureRepository } from '@/gateways/PrismaStructureRepository'
import { PrismaTransactionRepository } from '@/gateways/PrismaTransactionRepository'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { ResultAsync } from '@/use-cases/CommandHandler'
import { AjouterUnMembre } from '@/use-cases/commands/AjouterUnMembre'
import { ChoixContactData } from '@/use-cases/commands/shared/MembreRepository'

export async function ajouterUnMembreAction(actionParams: ActionParams): ResultAsync<ReadonlyArray<string>> {
  return avecJournalisationMin(async () => {
    const validationResult = validator.safeParse(actionParams)

    if (validationResult.error) {
      // Vérifier si l'erreur concerne les données de l'entreprise
      const hasEntrepriseError = validationResult.error.issues.some((issue) => issue.path[0] === 'entreprise')

      if (hasEntrepriseError) {
        return ["Un problème est survenu en récupérant les informations de l'entreprise. Contactez le support ANCT."]
      }

      return validationResult.error.issues.map(({ message }) => message)
    }

    const result = await new AjouterUnMembre(
      new PrismaUtilisateurRepository(prisma.utilisateurRecord),
      new PrismaGouvernanceRepository(),
      new PrismaMembreRepository(),
      new PrismaStructureRepository(),
      new PrismaTransactionRepository(),
      new ApiBanGeocodingGateway(),
      { estLisible: peutLireLaStructure }
    ).handle({
      contact: actionParams.contact ? versChoixContactData(actionParams.contact) : undefined,
      contacts: validationResult.data.contacts,
      contactTechnique: actionParams.contactTechnique ? versChoixContactData(actionParams.contactTechnique) : undefined,
      entreprise: actionParams.entreprise,
      uidGestionnaire: await getSessionUtilisateurId(),
      uidGouvernance: actionParams.codeDepartement,
    })

    revalidatePath(validationResult.data.path)

    return [result === 'contactsDeLaStructureNonModifiables' ? MESSAGE_CONTACTS_NON_MODIFIABLES : result]
  })
}

const MESSAGE_CONTACTS_NON_MODIFIABLES =
  'Les contacts existants de cette structure ne peuvent être ni modifiés ni supprimés : vous pouvez seulement en ajouter.'

function versChoixContactData(choix: ChoixContactAction): ChoixContactData {
  if (choix.type === 'existant') {
    return { contactExistantId: choix.contactExistantId, type: 'existant' }
  }
  return {
    donnees: { email: choix.email, fonction: choix.fonction, nom: choix.nom, prenom: choix.prenom },
    type: 'nouveau',
  }
}

type ChoixContactAction =
  | Readonly<{ contactExistantId: number; type: 'existant' }>
  | Readonly<{ email: string; fonction: string; nom: string; prenom: string; type: 'nouveau' }>

type ContactAction = Readonly<{
  email: string
  fonction: string
  nom: string
  prenom: string
}>

type ActionParams = Readonly<{
  codeDepartement: string
  contact?: ChoixContactAction
  contacts?: Readonly<{
    aAjouter: ReadonlyArray<ContactAction>
    aModifier: ReadonlyArray<ContactAction & Readonly<{ id: number }>>
    aSupprimer: ReadonlyArray<number>
  }>
  contactTechnique?: ChoixContactAction
  entreprise: Readonly<{
    adresse: string
    categorieJuridiqueCode: string
    categorieJuridiqueUniteLegale: string
    codeInsee: string
    codePostal: string
    commune: string
    nom: string
    nomVoie: string
    numeroVoie: string
    siret: string
  }>
  path: string
}>

const contactSchema = z.object({
  email: z.string().email({ message: "L'email doit être valide" }),
  fonction: z.string().min(1, { message: 'La fonction du contact doit être renseignée' }),
  nom: z.string().min(1, { message: 'Le nom du contact doit être renseigné' }),
  prenom: z.string().min(1, { message: 'Le prénom du contact doit être renseigné' }),
})

const identifiantContactSchema = z
  .number()
  .int()
  .positive({ message: "L'identifiant du contact doit être un entier positif" })

const choixContactSchema = z.discriminatedUnion('type', [
  z.object({
    contactExistantId: z.number({ message: "L'identifiant du contact doit être un nombre" }),
    type: z.literal('existant'),
  }),
  z.object({
    email: z.string().email({ message: "L'email doit être valide" }),
    fonction: z.string().min(1, { message: 'La fonction du contact doit être renseignée' }),
    nom: z.string().min(1, { message: 'Le nom du contact doit être renseigné' }),
    prenom: z.string().min(1, { message: 'Le prénom du contact doit être renseigné' }),
    type: z.literal('nouveau'),
  }),
])

const validator = z.object({
  codeDepartement: z.string().min(1, { message: 'Le code département doit être renseigné' }),
  contact: choixContactSchema.optional(),
  contacts: z
    .object({
      aAjouter: z.array(contactSchema),
      aModifier: z.array(contactSchema.extend({ id: identifiantContactSchema })),
      aSupprimer: z.array(identifiantContactSchema),
    })
    .optional(),
  contactTechnique: choixContactSchema.optional(),
  entreprise: z.object({
    adresse: z.string().min(1, { message: "L'adresse doit être renseignée" }),
    categorieJuridiqueCode: z.string().optional(),
    categorieJuridiqueUniteLegale: z.string().min(1, { message: 'La catégorie juridique doit être renseignée' }),
    codeInsee: z.string().min(1, { message: 'Le code INSEE doit être renseigné' }),
    codePostal: z.string(),
    commune: z.string().min(1, { message: 'La commune doit être renseignée' }),
    nom: z.string().min(1, { message: "Le nom de l'entreprise doit être renseigné" }),
    nomVoie: z.string().min(1, { message: 'Le nom de voie doit être renseigné' }),
    numeroVoie: z.string(),
    siret: z.string().min(1, { message: 'Le SIRET doit être renseigné' }),
  }),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
})
