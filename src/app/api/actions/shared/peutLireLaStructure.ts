import { peutGererLaStructure } from './verifierDroitsStructure'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaListeStructuresLoader } from '@/gateways/PrismaListeStructuresLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

// Lecture de la fiche d'une structure (MIN-ADR-009) : elle figure dans la liste des structures de
// l'utilisateur, ou il peut déjà la modifier. Toute autre structure est refusée, périmètre vide compris.
export async function peutLireLaStructure(structureId: number): Promise<boolean> {
  const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
  const membreLoader = new PrismaMembreLoader()
  const contexte = await resoudreContexte(utilisateur, membreLoader)

  if (await new PrismaListeStructuresLoader().estDansLaListe(structureId, contexte.scopeFiltre())) {
    return true
  }
  return peutGererLaStructure(contexte, membreLoader, structureId)
}
