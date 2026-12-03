'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaRattachementReseauRepository } from '@/gateways/PrismaRattachementReseauRepository'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  DetacherUneStructureDUnReseau,
  DetacherUneStructureFailure,
} from '@/use-cases/commands/DetacherUneStructureDUnReseau'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

const MESSAGES_ECHEC: Readonly<Record<DetacherUneStructureFailure, string>> = {
  rattachementIntrouvable: 'Cette structure n’est pas rattachée à ce réseau',
}

export async function detacherUneStructureDUnReseauAction(actionParams: ActionParams): Promise<ReadonlyArray<string>> {
  return avecJournalisationMin(async () => {
    const validationResult = validator.safeParse(actionParams)
    if (validationResult.error) {
      return validationResult.error.issues.map(({ message }) => message)
    }

    // Garde : administration des groupements réservée aux administrateurs, comme l'accès à la page.
    const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
    const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
    if (!contexte.aCesRoles('administrateur_dispositif')) {
      return ['Action réservée aux administrateurs']
    }

    const { groupementId, path, structureId } = validationResult.data
    const result = await new DetacherUneStructureDUnReseau(new PrismaRattachementReseauRepository(), new Date()).handle(
      { groupementId, structureId }
    )
    if (result !== 'OK') {
      return [MESSAGES_ECHEC[result]]
    }

    revalidatePath(path)

    return ['OK']
  })
}

type ActionParams = Readonly<{
  groupementId: number
  path: string
  structureId: number
}>

const validator = z.object({
  groupementId: z.number().int().positive({ message: 'L’identifiant du groupement doit être un entier positif' }),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
  structureId: z.number().int().positive({ message: 'L’identifiant de la structure doit être un entier positif' }),
})
