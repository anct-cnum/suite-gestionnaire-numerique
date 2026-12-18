import PrismaAidantDetailsLoader from '@/gateways/AidantDetailsLoader'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaListeAidantsMediateursLoader } from '@/gateways/PrismaListeAidantsMediateursLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

// Lecture de la fiche d'un aidant (MIN-ADR-009) : il figure dans la liste des aidants de l'utilisateur,
// ou l'utilisateur peut déjà le modifier. Tout autre aidant est refusé, périmètre vide compris.
//
// L'identifiant doit être un entier décimal canonique, pour que l'aidant contrôlé soit celui que la
// fiche charge ensuite (`1e2` vaut 1 pour parseInt et 100 pour Number).
export async function peutLireLAidant(identifiant: string): Promise<boolean> {
  const utilisateur = await new PrismaUtilisateurLoader().findById(await getSessionUtilisateurId())
  if (!/^[1-9]\d{0,14}$/.test(identifiant)) {
    return false
  }
  const aidantId = Number(identifiant)
  const contexte = await resoudreContexte(utilisateur, new PrismaMembreLoader())

  if (await new PrismaListeAidantsMediateursLoader().estDansLaListe(aidantId, contexte.scopeFiltre())) {
    return true
  }
  const employeur = await new PrismaAidantDetailsLoader().employeur(aidantId)
  return contexte.peutGererAidant(employeur.structureEmployeuseId, employeur.codeDepartementEmployeur)
}
