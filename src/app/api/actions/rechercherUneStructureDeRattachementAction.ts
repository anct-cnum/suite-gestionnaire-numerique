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

// Lecture seule : recherche de la structure de rattachement dans le drawer « Créer un groupement » (#2464, RG9),
// réservée aux administrateurs comme la création. Même recherche que l'ajout d'une structure au réseau (#2442),
// sans groupement : la structure choisie n'entre pas dans le réseau, toutes sont sélectionnables.
export async function rechercherUneStructureDeRattachementAction(
  actionParams: ActionParams
): Promise<StructuresARattacherViewModel> {
  const validationResult = validator.safeParse(actionParams)
  if (validationResult.error) {
    return { annonce: validationResult.error.issues.map(({ message }) => message).join(' · '), structures: [] }
  }

  const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
  const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())
  if (!contexte.aCesRoles('administrateur_dispositif')) {
    return { annonce: 'Recherche réservée aux administrateurs', structures: [] }
  }

  const readModel = await new RechercherLesStructuresARattacher(new PrismaStructuresARattacherLoader()).handle({
    terme: validationResult.data.recherche,
  })

  return structuresARattacherPresenter(readModel)
}

type ActionParams = Readonly<{
  recherche: string
}>

const validator = z.object({
  recherche: z.string({ message: 'La recherche doit être un texte' }),
})
