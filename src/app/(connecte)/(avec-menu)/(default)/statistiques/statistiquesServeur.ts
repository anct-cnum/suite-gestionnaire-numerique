import { statistiquesCoopToMediateursData } from '@/components/coop/Statistiques/statistiquesCoopToMediateursData'
import type { StatistiquesMediateursData } from '@/components/coop/Statistiques/types'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import { createCoopStatistiquesLoader } from '@/gateways/factories/coopLoaderFactory'
import { PrismaLieuxCoopLoader } from '@/gateways/PrismaLieuxCoopLoader'
import { PrismaStructuresEmployeusesCoopLoader } from '@/gateways/PrismaStructuresEmployeusesCoopLoader'
import { clamperPeriode } from '@/shared/dispositif'
import { uuidPattern } from '@/shared/patterns'
import type { StatistiquesFilters } from '@/use-cases/queries/RecupererStatistiquesCoop'
import { StatistiquesPageFilters } from '@/use-cases/queries/RecupererStatistiquesPage'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

export function construireFiltres(
  params: StatistiquesSearchParams,
  scopeFiltre: ScopeFiltre,
  aujourdhui: string
): Readonly<{ au: string; du: string }> & StatistiquesPageFilters {
  const { au: dateFin, du: dateDebut } = clamperPeriode(params.du, params.au, aujourdhui)

  const communesActives = params.communes?.split(',').filter(Boolean) ?? []
  const departementsActifs = departementsAutorises(params.departements?.split(',').filter(Boolean) ?? [], scopeFiltre)
  const lieuxActifs = params.lieux?.split(',').filter(Boolean) ?? []
  const structuresEmployeusesActives =
    scopeFiltre.type === 'structure' ? [] : (params.structuresEmployeuses?.split(',').filter(Boolean) ?? [])
  // Filtre tags réservé aux gestionnaires (département, région, structure) :
  // pour l'administrateur, un ?tags= présent dans l'URL n'est pas pris en compte.
  // Un id de tag malformé ferait échouer le cast ::uuid[] de la requête statistiques : il est écarté.
  const tagsActifs =
    scopeFiltre.type === 'national' ? [] : (params.tags?.split(',').filter((tag) => uuidPattern.test(tag)) ?? [])
  const typesActifs = params.types?.split(',').filter(Boolean) ?? []
  const thematiqueNonAdminActifs = params.thematiqueNonAdministratives?.split(',').filter(Boolean) ?? []
  const thematiqueAdminActifs = params.thematiqueAdministratives?.split(',').filter(Boolean) ?? []

  // Les filtres sont exprimés en termes SGN : pas de coop_id ici.
  return {
    au: dateFin,
    communes: communesActives.length > 0 ? communesActives : undefined,
    departements: departementsActifs.length > 0 ? departementsActifs : undefined,
    du: dateDebut,
    lieux: lieuxActifs.length > 0 ? lieuxActifs : undefined,
    scopeFiltre,
    structuresEmployeuses: structuresEmployeusesActives.length > 0 ? structuresEmployeusesActives : undefined,
    tags: tagsActifs.length > 0 ? tagsActifs : undefined,
    thematiqueAdministratives: thematiqueAdminActifs.length > 0 ? thematiqueAdminActifs : undefined,
    thematiqueNonAdministratives: thematiqueNonAdminActifs.length > 0 ? thematiqueNonAdminActifs : undefined,
    types: typesActifs.length > 0 ? (typesActifs as ReadonlyArray<'Collectif' | 'Demarche' | 'Individuel'>) : undefined,
  }
}

export async function recupererStatistiques(
  filtres: StatistiquesPageFilters
): Promise<ErrorViewModel | StatistiquesMediateursData> {
  try {
    // Traduire les IDs SGN en coop_ids (UUIDs du schéma coop)
    const lieuxCoopIds = filtres.lieux ? await new PrismaLieuxCoopLoader().recupererCoopIds(filtres.lieux) : []

    // Scope implicite → filtres Coop
    let departementsDuScope: ReadonlyArray<string> | undefined
    if (filtres.scopeFiltre.type === 'departemental' && !filtres.departements) {
      departementsDuScope = [...filtres.scopeFiltre.codes]
    }

    // Filtre à la maille activité (structure_employeuse_main_id), pas médiateur : un médiateur ayant eu
    // plusieurs employeurs ne doit compter que pour les activités réalisées pour celle-ci.
    const structuresEmployeusesFiltre = await structuresEmployeusesDuScope(filtres)

    const coopFiltres: StatistiquesFilters = {
      au: filtres.au,
      communes: filtres.communes,
      departements: filtres.departements ?? departementsDuScope,
      du: filtres.du,
      lieux: lieuxCoopIds.length > 0 ? lieuxCoopIds : undefined,
      structuresEmployeuses: structuresEmployeusesFiltre,
      tags: filtres.tags,
      thematiqueAdministratives: filtres.thematiqueAdministratives,
      thematiqueNonAdministratives: filtres.thematiqueNonAdministratives,
      types: filtres.types,
    }

    const readModel = await createCoopStatistiquesLoader(false).recupererStatistiques(coopFiltres)
    const vueTerritorialisee =
      (coopFiltres.departements?.length ?? 0) > 0 ||
      (coopFiltres.communes?.length ?? 0) > 0 ||
      (coopFiltres.lieux?.length ?? 0) > 0 ||
      (coopFiltres.structuresEmployeuses?.length ?? 0) > 0
    return statistiquesCoopToMediateursData(readModel, vueTerritorialisee)
  } catch {
    return {
      message: 'Erreur de récupération des données',
      type: 'error',
    }
  }
}

export type StatistiquesSearchParams = Readonly<{
  au?: string
  communes?: string
  departements?: string
  du?: string
  lieux?: string
  structuresEmployeuses?: string
  tags?: string
  thematiqueAdministratives?: string
  thematiqueNonAdministratives?: string
  types?: string
}>

async function structuresEmployeusesDuScope(
  filtres: StatistiquesPageFilters
): Promise<ReadonlyArray<string> | undefined> {
  const { scopeFiltre, structuresEmployeuses } = filtres
  if (scopeFiltre.type === 'reseau') {
    const idsDuReseau = await new PrismaStructuresEmployeusesCoopLoader().recupererIdsDuReseau(scopeFiltre.id)
    const choisies = structuresEmployeuses ?? idsDuReseau
    const autorisees = choisies.filter((id) => idsDuReseau.includes(id))
    // Une liste vide vaudrait « aucun filtre », donc la vue France : aucune structure ne porte l'identifiant 0.
    return autorisees.length > 0 ? autorisees : ['0']
  }
  return structuresEmployeuses ?? (scopeFiltre.type === 'structure' ? [String(scopeFiltre.id)] : undefined)
}

// Un utilisateur ne peut pas filtrer au-delà de son scope via les search params de l'URL.
function departementsAutorises(departements: ReadonlyArray<string>, scopeFiltre: ScopeFiltre): ReadonlyArray<string> {
  if (scopeFiltre.type === 'national') {
    return departements
  }
  if (scopeFiltre.type === 'departemental') {
    const codesAutorises = new Set(scopeFiltre.codes)
    return departements.filter((code) => codesAutorises.has(code))
  }
  // Grand réseau (#2372 RG8) : le filtre département s'ajoute à celui des structures du réseau, toujours
  // appliqué (structuresEmployeusesDuScope) ; il ne peut donc que restreindre le périmètre.
  if (scopeFiltre.type === 'reseau') {
    return departements
  }
  return []
}
