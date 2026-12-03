import epci from '../../ressources/epci.json'
import { TypologieRole } from '@/domain/Role'
import { peutFiltrerDansSonPerimetre } from '@/shared/filtreGeographiquePerimetre'
import {
  FiltreFormations,
  FiltreGeographique,
  FiltreHabilitations,
  FiltreRoles,
  FiltresListeAidants,
} from '@/use-cases/queries/RecupererListeAidantsMediateurs'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// Types pour les paramètres d'URL
export interface FiltresURLParams {
  anciens?: string
  codeDepartement?: string
  codeEpci?: string
  codeRegion?: string
  formations?: string
  habilitations?: string
  page?: string
  recherche?: string
  roles?: string
}

/**
 * Parse les paramètres d'URL en filtres internes pour les composants
 */
export function parseURLParamsToFiltresInternes(params: URLSearchParams): FiltresInternes {
  return {
    anciens: params.get('anciens') === 'true',
    codeDepartement: params.get('codeDepartement'),
    codeEpci: params.get('codeEpci'),
    codeRegion: params.get('codeRegion'),
    formations: params.get('formations')?.split(',').filter(Boolean) ?? [],
    habilitations: params.get('habilitations')?.split(',').filter(Boolean) ?? [],
    roles: params.get('roles')?.split(',').filter(Boolean) ?? [],
  }
}

/**
 * Construit les filtres pour le use case à partir des paramètres d'URL
 */
export function buildFiltresListeAidants(
  params: FiltresURLParams,
  scopeFiltre: ScopeFiltre,
  utilisateurRole: TypologieRole,
  limite = 10
): FiltresListeAidants {
  const { anciens, formations, habilitations, page, recherche, roles } = params

  // Construction du filtre géographique - administrateurs (France entière) et gestionnaires région (leur région)
  const filtreGeographique = construireFiltreGeographique(params, scopeFiltre, utilisateurRole)

  return {
    anciens: anciens === 'true',
    formations:
      formations !== undefined && formations.length > 0 ? (formations.split(',') as FiltreFormations) : undefined,
    geographique: filtreGeographique,
    habilitations:
      habilitations !== undefined && habilitations.length > 0
        ? (habilitations.split(',') as FiltreHabilitations)
        : undefined,
    pagination: {
      limite,
      page: Number(page ?? '1'),
    },
    recherche: nettoyerRecherche(recherche),
    roles: roles !== undefined && roles.length > 0 ? (roles.split(',') as FiltreRoles) : undefined,
    scopeFiltre,
  }
}

/**
 * Construit les filtres pour l'export CSV (sans pagination)
 */
export function buildFiltresForExport(
  params: FiltresURLParams,
  scopeFiltre: ScopeFiltre,
  utilisateurRole: TypologieRole
): FiltresListeAidants {
  const filtres = buildFiltresListeAidants(params, scopeFiltre, utilisateurRole)
  return {
    ...filtres,
    pagination: {
      limite: 999999, // Limite très élevée pour récupérer tous les résultats
      page: 1,
    },
  }
}

/**
 * Convertit les paramètres internes (depuis le filtre drawer) vers URLSearchParams
 * Gère la conversion region/departement vers codeRegion/codeDepartement
 */
export function buildURLSearchParamsFromFilters(params: URLSearchParams): URLSearchParams {
  const convertedParams = new URLSearchParams()

  // Filtre géographique - conversion des noms
  const region = params.get('region') ?? params.get('codeRegion')
  const departement = params.get('departement') ?? params.get('codeDepartement')
  const codeEpci = params.get('codeEpci')

  if (region !== null && region !== '') {
    convertedParams.set('codeRegion', region)
  }
  if (departement !== null && departement !== '') {
    convertedParams.set('codeDepartement', departement)
  }
  if (codeEpci !== null && codeEpci !== '') {
    convertedParams.set('codeEpci', codeEpci)
  }

  // Filtre anciens
  const anciens = params.get('anciens')
  if (anciens === 'true') {
    convertedParams.set('anciens', 'true')
  }

  // Autres filtres - copie directe
  const roles = params.get('roles')
  const habilitations = params.get('habilitations')
  const formations = params.get('formations')

  if (roles !== null && roles !== '') {
    convertedParams.set('roles', roles)
  }
  if (habilitations !== null && habilitations !== '') {
    convertedParams.set('habilitations', habilitations)
  }
  if (formations !== null && formations !== '') {
    convertedParams.set('formations', formations)
  }

  return convertedParams
}

/**
 * Supprime un filtre spécifique des paramètres
 */
export function removeFilterFromParams(params: URLSearchParams, paramKey: string, paramValue: string): URLSearchParams {
  const newParams = new URLSearchParams(params)

  if (paramKey === 'anciens') {
    newParams.delete('anciens')
  } else if (paramKey === 'codeRegion' || paramKey === 'codeDepartement' || paramKey === 'codeEpci') {
    // Pour les filtres géographiques, supprimer complètement les trois
    newParams.delete('codeRegion')
    newParams.delete('codeDepartement')
    newParams.delete('codeEpci')
  } else {
    // Pour les autres filtres, retirer la valeur spécifique
    const currentValue = newParams.get(paramKey)
    if (currentValue !== null && currentValue !== '') {
      const values = currentValue.split(',').filter((value) => value !== paramValue)
      if (values.length > 0) {
        newParams.set(paramKey, values.join(','))
      } else {
        newParams.delete(paramKey)
      }
    }
  }

  return newParams
}

/**
 * Obtient la liste des filtres actifs pour l'affichage
 */
export function getActiveFilters(params: URLSearchParams): Array<{
  label: string
  paramKey: string
  paramValue: string
}> {
  const filtres: Array<{ label: string; paramKey: string; paramValue: string }> = []

  const anciensParam = params.get('anciens')
  const codeRegion = params.get('codeRegion')
  const codeDepartement = params.get('codeDepartement')
  const codeEpci = params.get('codeEpci')
  const roles = params.get('roles')
  const habilitations = params.get('habilitations')
  const formations = params.get('formations')

  if (anciensParam === 'true') {
    filtres.push({
      label: 'Anciens inclus',
      paramKey: 'anciens',
      paramValue: 'true',
    })
  }

  // Filtre géographique
  if (codeEpci !== null && codeEpci !== '') {
    const unEpci = epci.find((candidat) => candidat.code === codeEpci)
    filtres.push({
      label: unEpci?.nom ?? `EPCI ${codeEpci}`,
      paramKey: 'codeEpci',
      paramValue: codeEpci,
    })
  } else if (codeDepartement !== null && codeDepartement !== '') {
    filtres.push({
      label: `Dép: ${codeDepartement}`,
      paramKey: 'codeDepartement',
      paramValue: codeDepartement,
    })
  } else if (codeRegion !== null && codeRegion !== '') {
    filtres.push({
      label: `Rég: ${codeRegion}`,
      paramKey: 'codeRegion',
      paramValue: codeRegion,
    })
  }

  // Filtres multiples
  if (roles !== null && roles !== '') {
    roles.split(',').forEach((role) => {
      filtres.push({ label: role, paramKey: 'roles', paramValue: role })
    })
  }

  if (habilitations !== null && habilitations !== '') {
    habilitations.split(',').forEach((habilitation) => {
      filtres.push({ label: habilitation, paramKey: 'habilitations', paramValue: habilitation })
    })
  }

  if (formations !== null && formations !== '') {
    formations.split(',').forEach((formation) => {
      filtres.push({ label: formation, paramKey: 'formations', paramValue: formation })
    })
  }

  return filtres
}

function construireFiltreGeographique(
  params: FiltresURLParams,
  scopeFiltre: ScopeFiltre,
  utilisateurRole: TypologieRole
): FiltreGeographique | undefined {
  const { codeDepartement, codeEpci, codeRegion } = params

  if (utilisateurRole === 'Administrateur dispositif') {
    if (estRenseigne(codeEpci)) {
      return { code: codeEpci, type: 'epci' }
    }
    if (estRenseigne(codeDepartement)) {
      return { code: codeDepartement, type: 'departement' }
    }
    if (estRenseigne(codeRegion)) {
      return { code: codeRegion, type: 'region' }
    }
    return undefined
  }

  if (peutFiltrerDansSonPerimetre(utilisateurRole, scopeFiltre)) {
    // Le département est validé contre un scope departemental ; l'EPCI, et le département d'un réseau,
    // sont intersectés avec le scope en SQL (décision PO #1279, #2372 RG8).
    if (estRenseigne(codeEpci)) {
      return { code: codeEpci, type: 'epci' }
    }
    if (
      estRenseigne(codeDepartement) &&
      (scopeFiltre.type !== 'departemental' || scopeFiltre.codes.includes(codeDepartement))
    ) {
      return { code: codeDepartement, type: 'departement' }
    }
  }

  return undefined
}

function estRenseigne(valeur?: string): valeur is string {
  return valeur !== undefined && valeur !== ''
}

function nettoyerRecherche(valeur?: string): string | undefined {
  const nettoye = valeur?.trim() ?? ''
  return nettoye === '' ? undefined : nettoye
}

// Types pour les filtres internes utilisés dans les composants
interface FiltresInternes {
  anciens: boolean
  codeDepartement: null | string
  codeEpci: null | string
  codeRegion: null | string
  formations: Array<string>
  habilitations: Array<string>
  roles: Array<string>
}
