'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaRattachementReseauRepository } from '@/gateways/PrismaRattachementReseauRepository'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  RattacherUneStructureAUnReseau,
  RattacherUneStructureFailure,
} from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

const MESSAGES_ECHEC: Readonly<Record<RattacherUneStructureFailure, string>> = {
  groupementNonReseau: 'Seul un grand réseau peut recevoir des structures',
  structureDejaRattachee: 'Cette structure est déjà rattachée à ce réseau',
  structureIntrouvable: 'Structure introuvable',
  structureRattacheeAUnAutreReseau:
    'Cette structure est rattachée à un autre réseau : détachez-la d’abord de ce réseau',
}

export async function rattacherUneStructureAUnReseauAction(actionParams: ActionParams): Promise<ReadonlyArray<string>> {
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
    const result = await new RattacherUneStructureAUnReseau(new PrismaRattachementReseauRepository()).handle({
      groupementId,
      structureId,
    })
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
