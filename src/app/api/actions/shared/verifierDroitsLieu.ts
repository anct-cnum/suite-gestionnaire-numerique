import { estUnIdentifiantDeLieu } from './identifiantDeLieu'
import prisma from '../../../../../prisma/prismaClient'
import { GestionnaireGroupement } from '@/domain/GestionnaireGroupement'
import { GestionnaireStructure } from '@/domain/GestionnaireStructure'
import { LieuInclusion } from '@/domain/LieuInclusion'
import { Utilisateur } from '@/domain/Utilisateur'
import { getSessionUtilisateurId } from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaLieuxDeLaStructureLoader } from '@/gateways/PrismaLieuxDeLaStructureLoader'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaRecupererLieuDetailsLoader } from '@/gateways/PrismaRecupererLieuDetailsLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'
import { LieuDetailsReadModel } from '@/use-cases/queries/RecupererLieuDetails'
import { resoudreContexte } from '@/use-cases/queries/ResoudreContexte'

// Vérification partagée par toutes les actions sur un lieu d'inclusion :
// session → [flag bêta] → lieu chargé → droits du rôle. Un lieu géré dans la Coop
// suit les mêmes droits : le registre main.lieu_inclusion fait foi, la Coop y lit les
// corrections de MIN et les présente à ses médiateurs (#2105, ex-lecture seule #1951).
//
// L'identifiant reçu est refusé s'il n'est pas un entier décimal canonique, et le garde renvoie
// l'identifiant du lieu contrôlé : l'action doit écrire sur celui-là. Sinon une même chaîne peut
// désigner deux lieux, `1e2` étant lu 1 par parseInt et 100 par Number (#2427).
export async function verifierDroitsLieu(identifiant: string, options: Options): Promise<VerificationDroitsLieu> {
  if (!estUnIdentifiantDeLieu(identifiant)) {
    return refus('Identifiant de lieu invalide')
  }
  const lieuId = Number(identifiant)

  const utilisateurId = await getSessionUtilisateurId()

  if (options.reserveAuxBetaTesteurs) {
    const contexte = await resoudreContexte(
      await new PrismaUtilisateurLoader().findById(utilisateurId),
      new PrismaMembreLoader()
    )
    if (!contexte.peutGererLesLieux()) {
      return refus('Action réservée aux bêta-testeurs')
    }
  }

  const utilisateur = await new PrismaUtilisateurRepository(prisma.utilisateurRecord).get(utilisateurId)

  const lieu = await new PrismaRecupererLieuDetailsLoader().recuperer(String(lieuId))
  if ('type' in lieu) {
    return refus('Lieu non trouvé')
  }

  const peutModifier = LieuInclusion.peutEtreModifiePar(
    utilisateur,
    {
      codeDepartement: lieu.codeDepartement,
      codeRegion: lieu.codeRegion,
      estDansLePerimetreDuGroupement: await estLieuDuPerimetreDuGroupement(utilisateur, lieuId),
      estDeLaStructureDuDemandeur: await estLieuDeLaStructureDuDemandeur(utilisateur, lieuId),
    },
    await departementsCoportesParLeDemandeur(utilisateur)
  )
  if (!peutModifier) {
    return refus(`Vous n'avez pas les droits pour ${options.action} ce lieu`)
  }

  return { lieu, lieuId: String(lieuId), statut: 'ok' }
}

// Départements des gouvernances dont la structure du DEMANDEUR est co-porteuse (membre confirmé) :
// c'est son périmètre qui est comparé au lieu, jamais celui de la structure du lieu (#1979). Un
// co-porteur a sur les lieux de son département les mêmes droits qu'un gestionnaire département ;
// un simple membre de gouvernance n'en a aucun (#2081).
export async function departementsCoportesParLeDemandeur(utilisateur: Utilisateur): Promise<ReadonlyArray<string>> {
  if (!(utilisateur instanceof GestionnaireStructure)) {
    return []
  }
  const appartenances = await new PrismaMembreLoader().getToutesAppartenancesParStructureId(
    utilisateur.state.structureUid.value
  )
  return appartenances
    .filter((appartenance) => appartenance.estCoporteur)
    .map((appartenance) => appartenance.codeDepartement)
}

// Un lieu est à la structure du demandeur selon la même définition que le listing des lieux : tous les
// employeurs du lieu, lieux quittés compris (#2092). Seul un gestionnaire de structure en tire des droits.
export async function estLieuDeLaStructureDuDemandeur(utilisateur: Utilisateur, lieuId: number): Promise<boolean> {
  if (!(utilisateur instanceof GestionnaireStructure)) {
    return false
  }
  return new PrismaLieuxDeLaStructureLoader().estLieuDeLaStructure(lieuId, utilisateur.state.structureUid.value)
}

// Un lieu est au groupement du demandeur s'il figure dans sa liste des lieux (MIN-ADR-008).
export async function estLieuDuPerimetreDuGroupement(utilisateur: Utilisateur, lieuId: number): Promise<boolean> {
  if (!(utilisateur instanceof GestionnaireGroupement)) {
    return false
  }
  const contexte = await resoudreContexte(
    await new PrismaUtilisateurLoader().findById(utilisateur.state.uid.value),
    new PrismaMembreLoader()
  )
  return new PrismaLieuxDeLaStructureLoader().estDansLaListe(lieuId, contexte.scopeFiltre())
}

type VerificationDroitsLieu =
  | Readonly<{ lieu: LieuDetailsReadModel; lieuId: string; statut: 'ok' }>
  | Readonly<{ message: string; statut: 'refus' }>

type Options = Readonly<{
  action: 'modifier' | 'supprimer'
  reserveAuxBetaTesteurs: boolean
}>

function refus(message: string): VerificationDroitsLieu {
  return { message, statut: 'refus' }
}
