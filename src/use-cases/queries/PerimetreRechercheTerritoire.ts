import { PerimetreRechercheTerritoires } from './RechercherTerritoires'
import { Contexte } from './ResoudreContexte'

// Source d'autorité unique du périmètre de recherche territoriale du tableau de bord :
// utilisée par la route API de recherche, l'affichage du sélecteur et le contrôle d'accès des pages.
export function perimetreRechercheDuContexte(contexte: Contexte): null | PerimetreRechercheTerritoires {
  if (contexte.aCesRoles('administrateur_dispositif')) {
    return { type: 'complet' }
  }

  if (contexte.aCesRoles('gestionnaire_departement', 'gestionnaire_region') || contexte.estCoporteur()) {
    const codesDepartement = contexte.codesDepartementsDuPerimetre()
    return codesDepartement.length === 0 ? null : { codesDepartement, type: 'departements' }
  }

  // Un gestionnaire de structure hors gouvernance ne voit que les données de sa structure :
  // aucune navigation territoriale, donc pas de périmètre de recherche.
  return null
}

// Filtres géographiques des listes d'un gestionnaire de groupement (#2372 RG8) : les départements de son
// territoire (hub) ou ceux de ses structures (grand réseau). Distinct de perimetreRechercheDuContexte :
// il n'ouvre pas les tableaux de bord territoriaux. Vide si le groupement n'a ni territoire ni structure.
export async function perimetreRechercheDuGroupement(
  contexte: Contexte,
  loader: DepartementsDuReseauLoader
): Promise<null | PerimetreRechercheTerritoires> {
  if (!contexte.aCesRoles('gestionnaire_groupement')) {
    return null
  }
  const scope = contexte.scopeFiltre()
  if (scope.type === 'departemental') {
    return { codesDepartement: scope.codes, type: 'departements' }
  }
  if (scope.type === 'reseau') {
    return { codesDepartement: await loader.departementsDesStructuresDuReseau(scope.id), type: 'departements' }
  }
  return { codesDepartement: [], type: 'departements' }
}

export interface DepartementsDuReseauLoader {
  departementsDesStructuresDuReseau(groupementId: number): Promise<ReadonlyArray<string>>
}
