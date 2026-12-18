import { reportLoaderError } from './shared/sentryErrorReporter'
import { structuresDuReseau } from './shared/structuresDuReseau'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import departements from '../../ressources/departements.json'
import {
  FiltreLabellisationStructures,
  FiltresListeStructures,
  ListeStructuresLoader,
  ListeStructuresReadModel,
  StructureListeReadModel,
} from '@/use-cases/queries/RecupererListeStructures'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'
import { ErrorReadModel } from '@/use-cases/queries/shared/ErrorReadModel'

export class PrismaListeStructuresLoader implements ListeStructuresLoader {
  // Structure de la liste d'un utilisateur : même périmètre que la liste, pour que lire une fiche et la
  // trouver dans sa liste ne divergent jamais (MIN-ADR-009).
  async estDansLaListe(structureId: number, scopeFiltre: ScopeFiltre): Promise<boolean> {
    const structures = await prisma.$queryRaw<ReadonlyArray<Readonly<{ id: number }>>>`
      WITH ${this.buildScopeCte({ scopeFiltre })}
      SELECT id FROM structures_dans_scope WHERE id = ${structureId}
    `
    return structures.length > 0
  }

  async get(filtres: FiltresListeStructures): Promise<ErrorReadModel | ListeStructuresReadModel> {
    try {
      const { pagination } = filtres
      const safePage = Math.max(1, pagination.page)
      const offset = (safePage - 1) * pagination.limite
      const limitOffset = Prisma.sql`LIMIT ${pagination.limite} OFFSET ${offset}`

      const [structures, stats, total] = await Promise.all([
        this.queryStructures(filtres, limitOffset),
        this.getStatistiques(filtres),
        this.queryTotal(filtres),
      ])

      return {
        displayPagination: total > pagination.limite,
        limite: pagination.limite,
        page: pagination.page,
        structures: structures.map((structure) => this.mapToStructure(structure)),
        total,
        totalAvecConventionConseillerNumerique: stats.totalAvecConventionConseillerNumerique,
        totalHabiliteesAidantsConnect: stats.totalHabiliteesAidantsConnect,
        totalLabelliseesConseillerNumerique: stats.totalLabelliseesConseillerNumerique,
        totalPages: Math.ceil(total / pagination.limite),
        totalStructures: stats.totalStructures,
      }
    } catch (error) {
      reportLoaderError(error, 'PrismaListeStructuresLoader', { filtres, operation: 'get' })
      return {
        message: 'Impossible de récupérer la liste des structures',
        type: 'error',
      }
    }
  }

  async getForExport(filtres: FiltresListeStructures): Promise<Array<StructureListeReadModel> | ErrorReadModel> {
    try {
      const structures = await this.queryStructures(filtres, Prisma.empty)
      return structures.map((structure) => this.mapToStructure(structure))
    } catch (error) {
      reportLoaderError(error, 'PrismaListeStructuresLoader', { filtres, operation: 'getForExport' })
      return {
        message: "Impossible de récupérer la liste des structures pour l'export",
        type: 'error',
      }
    }
  }

  // Étape 1 — Périmètre d'accès : "quelles structures ai-je le droit de voir ?"
  // Le filtre géographique explicite (UI) prend le pas sur le scope, mais reste intersecté
  // avec lui (défense en profondeur — décision PO #1279) : départements, structure ou réseau (#2372 RG8).
  private buildScopeCte(filtres: Pick<FiltresListeStructures, 'geographique' | 'scopeFiltre'>): Prisma.Sql {
    const { geographique, scopeFiltre } = filtres

    if (geographique) {
      const intersectionScope = intersectionStructuresAvecLeScope(scopeFiltre)
      if (geographique.type === 'epci') {
        return Prisma.sql`structures_dans_scope AS (
          SELECT sa.id
          FROM main.structure_administrative sa
          LEFT JOIN main.adresse a ON a.id = sa.adresse_id
          WHERE sa.deleted_at IS NULL
            AND a.code_insee IN (
              SELECT c.code_insee
              FROM admin.commune c
              JOIN admin.commune_epci ce ON ce.commune_id = c.id
              JOIN admin.epci e ON e.id = ce.epci_id
              WHERE e.code = ${geographique.code}
            )
            ${intersectionScope}
        )`
      }
      const codesDepartements =
        geographique.type === 'region'
          ? departements.filter((dept) => dept.regionCode === geographique.code).map((dept) => dept.code)
          : [geographique.code]
      return Prisma.sql`structures_dans_scope AS (
        SELECT sa.id
        FROM main.structure_administrative sa
        LEFT JOIN main.adresse a ON a.id = sa.adresse_id
        WHERE sa.deleted_at IS NULL
          AND a.departement = ANY(${codesDepartements})
          ${intersectionScope}
      )`
    }

    return Prisma.sql`structures_dans_scope AS (
      SELECT sa.id
      FROM main.structure_administrative sa
      LEFT JOIN main.adresse a ON a.id = sa.adresse_id
      WHERE sa.deleted_at IS NULL
        ${intersectionStructuresAvecLeScope(scopeFiltre)}
    )`
  }

  // Étape 2 — Filtres UI : "parmi les structures accessibles, lesquelles correspondent à la recherche ?"
  private buildWhereConditions(labellisation?: FiltreLabellisationStructures, recherche?: string): Prisma.Sql {
    const conditions: Array<Prisma.Sql> = []

    // Recherche libre sur le nom / la raison sociale et le SIRET
    if (recherche !== undefined && recherche !== '') {
      const motif = motifRecherche(recherche)
      conditions.push(Prisma.sql`(
        sa.denomination_sirene ILIKE ${motif}
        OR sa.denomination_antenne ILIKE ${motif}
        OR sa.siret ILIKE ${motif}
      )`)
    }

    // Label conseiller numérique actif (durée 3 mois, cf. estLabelConumActif) OU poste conum actif (non rendu)
    if (labellisation === 'conseiller-numerique') {
      conditions.push(Prisma.sql`(
        EXISTS (
          SELECT 1 FROM main.conum_labellisation cl
          WHERE cl.structure_id = sa.id AND cl.date_attestation > now() - interval '3 months'
        )
        OR EXISTS (SELECT 1 FROM main.poste p WHERE p.structure_id = sa.id AND p.etat <> 'rendu')
      )`)
    }

    if (labellisation === 'aidants-connect') {
      conditions.push(Prisma.sql`sa.structure_ac_id IS NOT NULL`)
    }

    return conditions.length > 0 ? Prisma.sql`AND ${Prisma.join(conditions, ' AND ')}` : Prisma.empty
  }

  // Statistiques des blocs résumé : tous les filtres s'appliquent, recherche libre comprise.
  private async getStatistiques(filtres: FiltresListeStructures): Promise<{
    totalAvecConventionConseillerNumerique: number
    totalHabiliteesAidantsConnect: number
    totalLabelliseesConseillerNumerique: number
    totalStructures: number
  }> {
    const scopeCte = this.buildScopeCte(filtres)
    const whereConditions = this.buildWhereConditions(filtres.labellisation, filtres.recherche)

    // Même règle que le tag et le filtre : label actif (cf. estLabelConumActif) OU poste conum actif (non rendu)
    const result = await prisma.$queryRaw<
      Array<{ aidants_connect: bigint; conum: bigint; convention_conum: bigint; total: bigint }>
    >`
      WITH ${scopeCte}
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE sa.structure_ac_id IS NOT NULL) AS aidants_connect,
        COUNT(*) FILTER (WHERE
          EXISTS (
            SELECT 1 FROM main.conum_labellisation cl
            WHERE cl.structure_id = sa.id AND cl.date_attestation > now() - interval '3 months'
          )
          OR EXISTS (SELECT 1 FROM main.poste p WHERE p.structure_id = sa.id AND p.etat <> 'rendu')
        ) AS conum,
        COUNT(*) FILTER (WHERE
          EXISTS (SELECT 1 FROM main.poste p WHERE p.structure_id = sa.id AND p.etat <> 'rendu')
        ) AS convention_conum
      FROM main.structure_administrative sa
      JOIN structures_dans_scope sds ON sds.id = sa.id
      WHERE true
        ${whereConditions}
    `

    return {
      totalAvecConventionConseillerNumerique: Number(result[0]?.convention_conum ?? 0),
      totalHabiliteesAidantsConnect: Number(result[0]?.aidants_connect ?? 0),
      totalLabelliseesConseillerNumerique: Number(result[0]?.conum ?? 0),
      totalStructures: Number(result[0]?.total ?? 0),
    }
  }

  private mapToStructure(structure: StructureQueryResult): StructureListeReadModel {
    return {
      adresse: structure.adresse ?? '',
      codePostal: structure.code_postal ?? '',
      commune: structure.commune ?? '',
      derniereAttestationLabelConum: structure.derniere_attestation,
      estHabiliteeAidantsConnect: structure.aidants_connect,
      estMembreFne: structure.est_membre_fne,
      id: structure.id,
      nom: structure.nom ?? '',
      nombreRessourcesHumaines: Number(structure.nombre_ressources_humaines),
      possedePosteConum: structure.possede_poste,
      possedePosteConumActif: structure.possede_poste_actif,
      siret: structure.siret ?? '',
      typologie: structure.typologie ?? '',
    }
  }

  private async queryStructures(
    filtres: FiltresListeStructures,
    limitOffset: Prisma.Sql
  ): Promise<Array<StructureQueryResult>> {
    const scopeCte = this.buildScopeCte(filtres)
    const whereConditions = this.buildWhereConditions(filtres.labellisation, filtres.recherche)

    return prisma.$queryRaw<Array<StructureQueryResult>>`
      WITH ${scopeCte},
      -- Calculé une seule fois puis joint : une sous-requête par structure réévaluait toute la vue personne_enrichie.
      -- structure_employeuse_id étant une affectation active, l'affectation active suffit à couvrir les deux cas.
      ressources_humaines AS (
        SELECT pae.structure_administrative_id AS structure_id, COUNT(DISTINCT pe.id) AS nombre
        FROM main.personne_affectations_emploi pae
        JOIN min.personne_enrichie pe ON pe.id = pae.personne_id
        WHERE pae.est_active = true
          AND (pe.est_actuellement_mediateur_en_poste = true OR pe.est_actuellement_aidant_numerique_en_poste = true)
        GROUP BY pae.structure_administrative_id
      )
      SELECT
        sa.id,
        COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom,
        sa.siret,
        cj.nom AS typologie,
        a.code_postal,
        a.nom_commune AS commune,
        TRIM(CONCAT_WS(' ', a.numero_voie::text, a.repetition, a.nom_voie)) AS adresse,
        sa.structure_ac_id IS NOT NULL AS aidants_connect,
        (
          SELECT MAX(cl.date_attestation) FROM main.conum_labellisation cl
          WHERE cl.structure_id = sa.id
        ) AS derniere_attestation,
        EXISTS (SELECT 1 FROM main.poste p WHERE p.structure_id = sa.id AND p.etat <> 'rendu') AS possede_poste_actif,
        EXISTS (SELECT 1 FROM main.poste p WHERE p.structure_id = sa.id) AS possede_poste,
        EXISTS (SELECT 1 FROM min.membre m WHERE m.structure_id = sa.id AND m.statut = 'confirme') AS est_membre_fne,
        COALESCE(rh.nombre, 0) AS nombre_ressources_humaines
      FROM main.structure_administrative sa
      JOIN structures_dans_scope sds ON sds.id = sa.id
      LEFT JOIN main.adresse a ON a.id = sa.adresse_id
      LEFT JOIN reference.categories_juridiques cj ON cj.code = sa.categorie_juridique
      LEFT JOIN ressources_humaines rh ON rh.structure_id = sa.id
      WHERE true
        ${whereConditions}
      ORDER BY nom ASC NULLS LAST, sa.id ASC
      ${limitOffset}
    `
  }

  // Total des résultats de la liste (recherche comprise) : sert à la pagination.
  private async queryTotal(filtres: FiltresListeStructures): Promise<number> {
    const scopeCte = this.buildScopeCte(filtres)
    const whereConditions = this.buildWhereConditions(filtres.labellisation, filtres.recherche)

    const result = await prisma.$queryRaw<Array<{ total: bigint }>>`
      WITH ${scopeCte}
      SELECT COUNT(*) AS total
      FROM main.structure_administrative sa
      JOIN structures_dans_scope sds ON sds.id = sa.id
      WHERE true
        ${whereConditions}
    `

    return Number(result[0]?.total ?? 0)
  }
}

// Recherche partielle insensible à la casse : échappe les jokers LIKE (\ % _) de la saisie utilisateur.
function motifRecherche(valeur: string): string {
  return `%${valeur.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')}%`
}

interface StructureQueryResult {
  adresse: null | string
  aidants_connect: boolean
  code_postal: null | string
  commune: null | string
  derniere_attestation: Date | null
  est_membre_fne: boolean
  id: number
  nom: null | string
  nombre_ressources_humaines: bigint
  possede_poste: boolean
  possede_poste_actif: boolean
  siret: null | string
  typologie: null | string
}

// Périmètre d'accès (alias sa = structure, a = son adresse), seul ou recoupé avec le filtre géographique.
function intersectionStructuresAvecLeScope(scopeFiltre: FiltresListeStructures['scopeFiltre']): Prisma.Sql {
  switch (scopeFiltre.type) {
    case 'departemental':
      return Prisma.sql`AND a.departement = ANY(${[...scopeFiltre.codes]})`
    case 'national':
      return Prisma.empty
    case 'reseau':
      return Prisma.sql`AND sa.id IN (${structuresDuReseau(scopeFiltre.id)})`
    case 'structure':
      return Prisma.sql`AND sa.id = ${scopeFiltre.id}`
    case 'structure_et_departements':
      return Prisma.sql`AND (a.departement = ANY(${[...scopeFiltre.codesCoportes]}) OR sa.id = ${scopeFiltre.id})`
  }
}
