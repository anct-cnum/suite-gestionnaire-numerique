'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaStructureTransfertRepository } from '@/gateways/PrismaStructureTransfertRepository'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  NotionCle,
  TransfererNotionsStructure,
  TransfertNotionsFailure,
} from '@/use-cases/commands/TransfererNotionsStructure'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

const MESSAGES_ECHEC: Readonly<Record<TransfertNotionsFailure, string>> = {
  aucuneNotionSelectionnee: 'Sélectionnez au moins une notion à transférer',
  collisionIdentifiantSource:
    'Un identifiant source (Idposte ou Aidants Connect) entre en collision avec la structure cible',
  collisionMembreGouvernance: 'La structure cible est déjà membre d’une gouvernance de la structure source',
  structureIntrouvable: 'Structure introuvable ou déjà supprimée',
  structuresRattacheesADeuxReseaux:
    'La structure source, supprimée par ce transfert, et la structure cible sont rattachées à deux réseaux différents. Détachez d’abord l’une des deux de son réseau, puis transférez.',
  transfertImpossibleMemeStructure: 'La structure source et la structure cible sont identiques',
}

export async function transfererNotionsStructureAction(actionParams: ActionParams): Promise<ReadonlyArray<string>> {
  return avecJournalisationMin(async () => {
    const validationResult = validator.safeParse(actionParams)
    if (validationResult.error) {
      return validationResult.error.issues.map(({ message }) => message)
    }

    // Garde : réservé aux administrateurs, comme la fusion des doublons.
    const utilisateurId = await getSessionUtilisateurId()
    const utilisateur = await new PrismaUtilisateurLoader().findById(utilisateurId)
    const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
    if (!contexte.aCesRoles('administrateur_dispositif')) {
      return ['Action réservée aux administrateurs']
    }

    const result = await new TransfererNotionsStructure(new PrismaStructureTransfertRepository()).handle({
      idCible: actionParams.idCible,
      idSource: actionParams.idSource,
      notions: actionParams.notions,
      uidUtilisateur: utilisateurId,
    })

    if (result !== 'OK') {
      return [MESSAGES_ECHEC[result]]
    }

    revalidatePath(actionParams.path)

    return ['OK']
  })
}

type ActionParams = Readonly<{
  idCible: number
  idSource: number
  notions: ReadonlyArray<NotionCle>
  path: string
}>

// Les valeurs doivent rester alignées sur le type NotionCle (use-case TransfererNotionsStructure).
const validator = z.object({
  idCible: z.number().int().positive({ message: 'La structure cible doit être un entier positif' }),
  idSource: z.number().int().positive({ message: 'La structure source doit être un entier positif' }),
  notions: z
    .array(z.enum(['aidantsConnect', 'contacts', 'coop', 'idposte', 'lieuInclusion', 'membre']))
    .min(1, { message: 'Sélectionnez au moins une notion à transférer' }),
  path: z.string().min(1, { message: 'Le chemin doit être renseigné' }),
})
