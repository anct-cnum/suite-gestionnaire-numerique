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

    const coopFiltres: StatistiquesFilters = {
      ...(await perimetreDesActivites(filtres)),
      au: filtres.au,
      communes: filtres.communes,
      du: filtres.du,
      lieux: lieuxCoopIds.length > 0 ? lieuxCoopIds : undefined,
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

// Scope implicite → filtres Coop. Les structures employeuses sont filtrées à la maille activité
// (structure_employeuse_main_id), pas médiateur : un médiateur ayant eu plusieurs employeurs ne doit compter
// que pour les activités réalisées pour celle-ci. Aucune structure ne porte l'identifiant 0 : un périmètre
// vide ne compte aucune activité, jamais la vue France.
async function perimetreDesActivites(
  filtres: StatistiquesPageFilters
): Promise<Pick<StatistiquesFilters, 'departements' | 'departementsOuStructureEmployeuse' | 'structuresEmployeuses'>> {
  const { departements, scopeFiltre, structuresEmployeuses } = filtres
  switch (scopeFiltre.type) {
    case 'departemental':
      return scopeFiltre.codes.length === 0
        ? { structuresEmployeuses: [AUCUNE_STRUCTURE] }
        : { departements: departements ?? scopeFiltre.codes, structuresEmployeuses }
    case 'national':
      return { departements, structuresEmployeuses }
    case 'reseau': {
      const idsDuReseau = await new PrismaStructuresEmployeusesCoopLoader().recupererIdsDuReseau(scopeFiltre.id)
      const autorisees = (structuresEmployeuses ?? idsDuReseau).filter((id) => idsDuReseau.includes(id))
      return { departements, structuresEmployeuses: autorisees.length > 0 ? autorisees : [AUCUNE_STRUCTURE] }
    }
    case 'structure':
      return { departements, structuresEmployeuses: structuresEmployeuses ?? [String(scopeFiltre.id)] }
    case 'structure_et_departements':
      // Un département choisi (parmi ceux qu'elle co-porte) restreint la vue à ce département.
      return departements === undefined
        ? {
            departementsOuStructureEmployeuse: {
              departements: scopeFiltre.codesCoportes,
              structureEmployeuse: scopeFiltre.id,
            },
            structuresEmployeuses,
          }
        : { departements, structuresEmployeuses }
  }
}

const AUCUNE_STRUCTURE = '0'

// Un utilisateur ne peut pas filtrer au-delà de son scope via les search params de l'URL.
function departementsAutorises(departements: ReadonlyArray<string>, scopeFiltre: ScopeFiltre): ReadonlyArray<string> {
  switch (scopeFiltre.type) {
    case 'departemental':
      return departements.filter((code) => scopeFiltre.codes.includes(code))
    case 'national':
      return departements
    // Grand réseau (#2372 RG8) : le filtre département s'ajoute à celui des structures du réseau, toujours
    // appliqué (perimetreDesActivites) ; il ne peut donc que restreindre le périmètre.
    case 'reseau':
      return departements
    case 'structure':
      return []
    case 'structure_et_departements':
      return departements.filter((code) => scopeFiltre.codesCoportes.includes(code))
  }
}
