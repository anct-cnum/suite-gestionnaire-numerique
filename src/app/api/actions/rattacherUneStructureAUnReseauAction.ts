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
  structureDejaRattachee: 'Cette structure ne peut pas être ajoutée : elle est déjà rattachée à un réseau.',
  structureIntrouvable: 'Structure introuvable',
  structureRattacheeAUnAutreReseau: 'Cette structure ne peut pas être ajoutée : elle est déjà rattachée à un réseau.',
}

export async function rattacherUneStructureAUnReseauAction(actionParams: ActionParams): Promise<ReadonlyArray<string>> {
  return avecJournalisationMin(
    async () => {
      const validationResult = validator.safeParse(actionParams)
      if (validationResult.error) {
        return validationResult.error.issues.map(({ message }) => message)
      }

      const { groupementId, path, structureId } = validationResult.data

      // Garde : le gestionnaire de ce réseau seul (#2442 RG12, #2444 RG10), pas l'administrateur (#2473, RG2) ; le type
      // du réseau (un hub n'a pas de structures rattachées) est contrôlé par la commande.
      const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
      const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
      if (!contexte.peutGererLeReseau(groupementId)) {
        return ['Action réservée au gestionnaire du réseau']
      }

      const result = await new RattacherUneStructureAUnReseau(new PrismaRattachementReseauRepository()).handle({
        groupementId,
        structureId,
      })
      if (result !== 'OK') {
        return [MESSAGES_ECHEC[result]]
      }

      revalidatePath(path)

      return ['OK']
    },
    { ouverteAuxGroupements: true }
  )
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
