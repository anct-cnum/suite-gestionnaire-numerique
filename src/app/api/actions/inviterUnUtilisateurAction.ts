'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { emailInvitationGatewayFactory } from './shared/emailInvitationGatewayFactory'
import { avecJournalisationMin } from './shared/journalisation'
import prisma from '../../../../prisma/prismaClient'
import { Roles } from '@/domain/Role'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { ResultAsync } from '@/use-cases/CommandHandler'
import { InviterUnUtilisateur } from '@/use-cases/commands/InviterUnUtilisateur'

export async function inviterUnUtilisateurAction(actionParams: ActionParams): ResultAsync<ReadonlyArray<string>> {
  return avecJournalisationMin(
    async () => {
      const validationResult = validator.safeParse(actionParams)

      if (validationResult.error) {
        return validationResult.error.issues.map(({ message }) => message)
      }

      const message = await new InviterUnUtilisateur(
        new PrismaUtilisateurRepository(prisma.utilisateurRecord),
        emailInvitationGatewayFactory,
        new Date(),
        new PrismaMembreLoader()
      ).handle({
        email: validationResult.data.email,
        nom: validationResult.data.nom,
        prenom: validationResult.data.prenom,
        role: validationResult.data.role
          ? {
              codeOrganisation: validationResult.data.codeOrganisation,
              type: validationResult.data.role,
            }
          : undefined,
        uidUtilisateurCourant: await getSessionUtilisateurId(),
      })

      revalidatePath(validationResult.data.path)

      return [message]
    },
    { ouverteAuxGroupements: true }
  )
}

type ActionParams = Readonly<{
  codeOrganisation?: string
  email: string
  nom: string
  path: string
  prenom: string
  role?: string
}>

const validator = z.object({
  codeOrganisation: z.string().min(1, { message: 'Le code organisation doit être renseigné' }).optional(),
  email: z.string().email({ message: 'L’email doit être valide' }),
  nom: z.string().min(1, { message: 'Le nom doit contenir au moins 1 caractère' }),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
  prenom: z.string().min(1, { message: 'Le prénom doit contenir au moins 1 caractère' }),
  role: z.enum(Roles, { message: 'Le rôle n’est pas correct' }).optional(),
})
