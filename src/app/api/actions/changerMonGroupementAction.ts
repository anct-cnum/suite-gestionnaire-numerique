'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import prisma from '../../../../prisma/prismaClient'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGroupementsLoader } from '@/gateways/PrismaGroupementsLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { ResultAsync } from '@/use-cases/CommandHandler'
import { ChangerMonGroupement } from '@/use-cases/commands/ChangerMonGroupement'
import { ListerLesGroupements } from '@/use-cases/queries/RecupererLesGroupements'

export async function changerMonGroupementAction(actionParams: ActionParams): ResultAsync<ReadonlyArray<string>> {
  return avecJournalisationMin(
    async () => {
      const validationResult = validator.safeParse(actionParams)

      if (validationResult.error) {
        return validationResult.error.issues.map(({ message }) => message)
      }

      // Le groupement choisi doit exister, y compris s'il vient d'être créé depuis la page Groupements.
      const groupements = await new ListerLesGroupements(new PrismaGroupementsLoader()).handle()
      if (!groupements.some(({ id }) => id === validationResult.data.nouvelIdGroupement)) {
        return ['Le groupement n’est pas correct']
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

const validator = z.object({
  nouvelIdGroupement: z.number(),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
})
