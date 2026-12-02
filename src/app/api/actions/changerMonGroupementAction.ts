'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import prisma from '../../../../prisma/prismaClient'
import groupements from '../../../../ressources/groupements.json'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { ResultAsync } from '@/use-cases/CommandHandler'
import { ChangerMonGroupement } from '@/use-cases/commands/ChangerMonGroupement'

export async function changerMonGroupementAction(actionParams: ActionParams): ResultAsync<ReadonlyArray<string>> {
  return avecJournalisationMin(
    async () => {
      const validationResult = validator.safeParse(actionParams)

      if (validationResult.error) {
        return validationResult.error.issues.map(({ message }) => message)
      }

      const message = await new ChangerMonGroupement(new PrismaUtilisateurRepository(prisma.utilisateurRecord)).handle({
        nouvelIdGroupement: validationResult.data.nouvelIdGroupement,
        uidUtilisateurCourant: await getSessionUtilisateurId(),
      })

      revalidatePath(actionParams.path)

      return [message]
    },
    { ouverteAuxGroupements: true }
  )
}

type ActionParams = Readonly<{
  nouvelIdGroupement: number
  path: string
}>

const idsGroupements = groupements.map((groupement) => groupement.id)

const validator = z.object({
  nouvelIdGroupement: z
    .number()
    .refine((id) => idsGroupements.includes(id), { message: 'Le groupement n’est pas correct' }),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
})
