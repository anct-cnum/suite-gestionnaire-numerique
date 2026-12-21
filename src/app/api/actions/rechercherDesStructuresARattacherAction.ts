'use server'

import { z } from 'zod'

import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaStructuresARattacherLoader } from '@/gateways/PrismaStructuresARattacherLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import {
  structuresARattacherPresenter,
  StructuresARattacherViewModel,
} from '@/presenters/structuresARattacherPresenter'
import { RechercherLesStructuresARattacher } from '@/use-cases/queries/RechercherLesStructuresARattacher'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

// Lecture seule : recherche du drawer « Ajouter une structure au réseau » (#2442), réservée à ceux qui peuvent
// ajouter des structures à ce réseau (mêmes droits que l'ajout : pas l'administrateur, #2473).
export async function rechercherDesStructuresARattacherAction(
  actionParams: ActionParams
): Promise<StructuresARattacherViewModel> {
  const validationResult = validator.safeParse(actionParams)
  if (validationResult.error) {
    return { annonce: validationResult.error.issues.map(({ message }) => message).join(' · '), structures: [] }
  }
  const { groupementId, recherche } = validationResult.data

  const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
  const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
  if (!contexte.peutGererLeReseau(groupementId)) {
    return { annonce: 'Recherche réservée au gestionnaire du réseau', structures: [] }
  }

  const readModel = await new RechercherLesStructuresARattacher(new PrismaStructuresARattacherLoader()).handle({
    groupementId,
    terme: recherche,
  })

  return structuresARattacherPresenter(readModel)
}

type ActionParams = Readonly<{
  groupementId: number
  recherche: string
}>

const validator = z.object({
  groupementId: z.number().int().positive({ message: 'L’identifiant du groupement doit être un entier positif' }),
  recherche: z.string(),
})
