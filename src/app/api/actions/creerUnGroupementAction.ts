'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { avecJournalisationMin } from './shared/journalisation'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGroupementRepository } from '@/gateways/PrismaGroupementRepository'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { CreerUnGroupement, CreerUnGroupementFailure } from '@/use-cases/commands/CreerUnGroupement'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

const MESSAGES_ECHEC: Readonly<Record<CreerUnGroupementFailure, string>> = {
  nomDejaPris: 'Ce nom est déjà pris par un autre groupement.',
  nomObligatoire: 'Le nom du groupement doit être renseigné',
  structureIntrouvable: 'Structure de rattachement introuvable',
  territoireObligatoire: 'Le territoire d’un hub doit être renseigné',
  territoireReserveAuxHubs: 'Seul un hub a un territoire',
}

// Création d'un groupement depuis la liste des groupements (#2464, lot 2), réservée aux administrateurs (RG13).
export async function creerUnGroupementAction(actionParams: ActionParams): Promise<ReadonlyArray<string>> {
  return avecJournalisationMin(async () => {
    const validationResult = validator.safeParse(actionParams)
    if (validationResult.error) {
      return validationResult.error.issues.map(({ message }) => message)
    }

    const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
    const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
    if (!contexte.aCesRoles('administrateur_dispositif')) {
      return ['Action réservée aux administrateurs']
    }

    const result = await new CreerUnGroupement(new PrismaGroupementRepository()).handle(validationResult.data)
    if (result !== 'OK') {
      return [MESSAGES_ECHEC[result]]
    }

    revalidatePath('/groupements')

    return ['OK']
  })
}

type ActionParams = Readonly<{
  nom: string
  structureDeRattachementId: null | number
  territoire: Readonly<{ departements: ReadonlyArray<string>; regions: ReadonlyArray<string> }>
  type: 'grand_reseau' | 'hub'
}>

const validator = z.object({
  nom: z.string().trim().min(1, { message: 'Le nom du groupement doit être renseigné' }),
  structureDeRattachementId: z
    .number()
    .int()
    .positive({ message: 'L’identifiant de la structure de rattachement doit être un entier positif' })
    .nullable(),
  territoire: z.object({
    departements: z.array(z.string().min(2).max(3, { message: 'Le code d’un département a 2 ou 3 caractères' })),
    regions: z.array(z.string().length(2, { message: 'Le code d’une région a 2 caractères' })),
  }),
  type: z.enum(['grand_reseau', 'hub'], { message: 'Le type doit être grand réseau ou hub' }),
})
