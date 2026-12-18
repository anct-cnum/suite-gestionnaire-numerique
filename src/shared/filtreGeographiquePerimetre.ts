import { TypologieRole } from '@/domain/Role'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Hors scope national, le filtre géographique des listes est ouvert :
// - aux gestionnaires région, sur leurs départements ;
// - aux gestionnaires de groupement (#2372 RG8), sur le territoire d'un hub (scope departemental)
//   ou les structures d'un grand réseau (scope reseau).
// Les loaders intersectent toujours le filtre avec le scope : il ne peut pas élargir le périmètre.
export function peutFiltrerDansSonPerimetre(utilisateurRole: TypologieRole, scope: ScopeFiltre): boolean {
  if (utilisateurRole === 'Gestionnaire région') {
    return scope.type === 'departemental'
  }
  if (utilisateurRole === 'Gestionnaire groupement') {
    return scope.type === 'departemental' || scope.type === 'reseau'
  }
  return false
}
