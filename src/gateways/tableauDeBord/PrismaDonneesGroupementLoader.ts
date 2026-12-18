import { recupererAccompagnementsMensuels } from './PrismaDonneesStructureLoader'
import { Prisma } from '../../../prisma/generated/client'
import prisma from '../../../prisma/prismaClient'
import { PrismaListeAidantsMediateursLoader } from '../PrismaListeAidantsMediateursLoader'
import { buildLieuxDansScopeCte } from '../shared/lieuxDansScope'
import { reportLoaderError } from '../shared/sentryErrorReporter'
import { structuresDuReseau } from '../shared/structuresDuReseau'
import { DonneesStructureReadModel } from '@/use-cases/queries/RecupererDonneesStructure'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'
import { ErrorReadModel } from '@/use-cases/queries/shared/ErrorReadModel'

// Chiffres clés de l'espace groupement (#2371). Les totaux sont ceux des pages de liste et des
// statistiques sur le même périmètre (RG7) : lieux actifs de la liste, aidants et médiateurs de la
// liste, accompagnements calculés comme la page Statistiques.
export class PrismaDonneesGroupementLoader {
  async get(scopeFiltre: ScopeFiltre, maintenant: Date): Promise<DonneesStructureReadModel | ErrorReadModel> {
    try {
      const [nombreLieux, aidants, accompagnementsMensuels] = await Promise.all([
        this.#compterLieux(scopeFiltre),
        new PrismaListeAidantsMediateursLoader().get({ pagination: { limite: 1, page: 1 }, scopeFiltre }),
        recupererAccompagnementsMensuels(
          jointureActivites(scopeFiltre),
          conditionActivites(scopeFiltre),
          maintenant,
          true
        ),
      ])
      if ('type' in aidants) {
        return aidants
      }

      return {
        accompagnementsMensuels,
        nombreLieux,
        nombreMediateurs: aidants.total,
        totalAccompagnements: accompagnementsMensuels.reduce((somme, mois) => somme + mois.nombre, 0),
      }
    } catch (error) {
      reportLoaderError(error, 'PrismaDonneesGroupementLoader', { operation: 'get', scopeFiltre })
      return {
        message: 'Impossible de récupérer les chiffres clés du groupement',
        type: 'error',
      }
    }
  }

  async #compterLieux(scopeFiltre: ScopeFiltre): Promise<number> {
    const result = await prisma.$queryRaw<ReadonlyArray<{ total: bigint }>>`
      WITH ${buildLieuxDansScopeCte(scopeFiltre, 'actif')}
      SELECT COUNT(*)::bigint AS total FROM lieux_dans_scope
    `
    return Number(result[0]?.total ?? 0)
  }
}

// Mêmes règles que PrismaStatistiquesCoopLoader : localisation de l'activité pour un territoire,
// structure employeuse pour un réseau.
function jointureActivites(scopeFiltre: ScopeFiltre): Prisma.Sql {
  return scopeFiltre.type === 'departemental' || scopeFiltre.type === 'structure_et_departements'
    ? Prisma.sql`LEFT JOIN coop.lieu_inclusion str ON str.id = a.structure_id`
    : Prisma.empty
}

function conditionActivites(scopeFiltre: ScopeFiltre): Prisma.Sql {
  switch (scopeFiltre.type) {
    case 'departemental':
      return activiteDansLesDepartements(scopeFiltre.codes)
    case 'national':
      return Prisma.sql`TRUE`
    case 'reseau':
      return Prisma.sql`a.structure_employeuse_main_id IN (${structuresDuReseau(scopeFiltre.id)})`
    case 'structure':
      return Prisma.sql`a.structure_employeuse_main_id = ${scopeFiltre.id}`
    case 'structure_et_departements':
      return Prisma.sql`(
        ${activiteDansLesDepartements(scopeFiltre.codesCoportes)}
        OR a.structure_employeuse_main_id = ${scopeFiltre.id}
      )`
  }
}

function activiteDansLesDepartements(codes: ReadonlyArray<string>): Prisma.Sql {
  const motifs = codes.map((code) => `${code}%`)
  return motifs.length === 0
    ? Prisma.sql`FALSE`
    : Prisma.sql`COALESCE(str.code_insee, a.lieu_code_insee) LIKE ANY (ARRAY[${Prisma.join(motifs)}]::text[])`
}
