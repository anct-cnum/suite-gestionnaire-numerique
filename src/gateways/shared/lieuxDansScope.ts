import { structuresDuReseau } from './structuresDuReseau'
import { Prisma } from '../../../prisma/generated/client'
import departements from '../../../ressources/departements.json'
import { FiltreGeographiqueLieux, StatutLieux } from '@/use-cases/queries/RecupererLieuxInclusion'
import { ScopeLieux } from '@/use-cases/queries/ResoudreContexte'

// Filtre élargi côté loader : ScopeLieux encode les droits (Contexte.scopeLieux()),
// la maille communes (EPCI du tableau de bord) est une vue territoriale sans équivalent en droits.
export type FiltreLieuxDansScope = Readonly<{ codesInsee: ReadonlyArray<string>; type: 'communes' }> | ScopeLieux

// Périmètre d'accès : "quels lieux ai-je le droit de voir ?"
// Source unique pour la liste des lieux et les compteurs du tableau de bord (#1488) afin
// que les volumes affichés soient strictement identiques.
// Le filtre géographique explicite (UI) prend le pas sur le scope, mais reste intersecté
// avec lui (défense en profondeur — décision PO #1279, #2372 RG8).
export function buildLieuxDansScopeCte(
  scopeFiltre: FiltreLieuxDansScope,
  statut: StatutLieux,
  geographique?: FiltreGeographiqueLieux
): Prisma.Sql {
  const filtreStatut = buildFiltreStatut(statut)

  if (geographique) {
    const intersectionScope = intersectionLieuxAvecLeScope(scopeFiltre)
    if (geographique.type === 'epci') {
      return Prisma.sql`lieux_dans_scope AS (
        SELECT l.id
        FROM main.lieu_inclusion l
        LEFT JOIN main.adresse a ON a.id = l.adresse_id
        WHERE a.code_insee IN (
            SELECT c.code_insee
            FROM admin.commune c
            JOIN admin.commune_epci ce ON ce.commune_id = c.id
            JOIN admin.epci e ON e.id = ce.epci_id
            WHERE e.code = ${geographique.code}
          )
          ${intersectionScope}
          ${filtreStatut}
      )`
    }
    const codesDepartements =
      geographique.type === 'region'
        ? departements.filter((dept) => dept.regionCode === geographique.code).map((dept) => dept.code)
        : [geographique.code]
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse a ON a.id = l.adresse_id
      WHERE a.departement = ANY(${codesDepartements})
        ${intersectionScope}
        ${filtreStatut}
    )`
  }

  if (scopeFiltre.type === 'communes') {
    const codesInsee = [...scopeFiltre.codesInsee]
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse a ON a.id = l.adresse_id
      WHERE a.code_insee = ANY(${codesInsee})
        ${filtreStatut}
    )`
  }

  if (scopeFiltre.type === 'departemental') {
    const codesDepartements = [...scopeFiltre.codes]
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse a ON a.id = l.adresse_id
      WHERE a.departement = ANY(${codesDepartements})
        ${filtreStatut}
    )`
  }

  if (scopeFiltre.type === 'structure_et_departements') {
    // Co-porteur (#2092) : les lieux des départements co-portés ∪ les lieux de sa structure.
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse a ON a.id = l.adresse_id
      WHERE (a.departement = ANY(${[...scopeFiltre.codesCoportes]}) OR ${conditionLieuDeLaStructure(scopeFiltre.id)})
        ${filtreStatut}
    )`
  }

  if (scopeFiltre.type === 'structure') {
    // scopeFiltre.id refere a une structure_administrative.id : seul le statut
    // du lieu distingue actifs et archives.
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      WHERE ${conditionLieuDeLaStructure(scopeFiltre.id)}
        ${filtreStatut}
    )`
  }

  if (scopeFiltre.type === 'reseau') {
    return Prisma.sql`lieux_dans_scope AS (
      SELECT l.id
      FROM main.lieu_inclusion l
      WHERE ${conditionLieuDesStructures(structuresDuReseau(scopeFiltre.id))}
        ${filtreStatut}
    )`
  }

  // Scope national : aucune restriction d'accès
  return Prisma.sql`lieux_dans_scope AS (
    SELECT l.id FROM main.lieu_inclusion l
    WHERE true
      ${filtreStatut}
  )`
}

// Lieu d'une structure administrative (alias `l` = main.lieu_inclusion). Depuis le retrait
// de l'asso lieu ↔ SA (#1711), le rattachement passe par les personnes : un médiateur employé
// par la SA y est affecté aujourd'hui, toutes sources d'emploi (plus min.personne_enrichie
// pour les médiateurs Coop sans paf_emploi).
// Le rattachement des lieux quittés (présence Coop pendant l'emploi dans la SA, #2092) a été
// retiré : il lisait les périodes d'emploi de coop.employes_structures, table supprimée par la
// Coop le 16/11/2026 (main fait foi pour les employeuses, ADR-002 Coop), et aucune autre
// source ne porte ces périodes.
// Source unique pour la liste des lieux, le filtre lieux des statistiques, le compteur
// du tableau de bord structure et les droits de modification d'un lieu (#2092).
export function conditionLieuDeLaStructure(structureId: number): Prisma.Sql {
  return conditionLieuDesStructures(Prisma.sql`${structureId}`)
}

// Même règle pour plusieurs structures (grand réseau) : liste de valeurs ou sous-requête.
export function conditionLieuDesStructures(structures: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM main.personne_affectations_lieu pal
    WHERE pal.lieu_id = l.id AND pal.est_active = true
      AND pal.personne_id IN (
        SELECT pae.personne_id FROM main.personne_affectations_emploi pae
        WHERE pae.structure_administrative_id IN (${structures}) AND pae.est_active = true
        UNION
        SELECT pe.id FROM min.personne_enrichie pe
        WHERE pe.structure_employeuse_id IN (${structures})
      )
  )`
}

// Intersection du filtre géographique avec le scope : un filtre ne peut jamais élargir le périmètre.
function intersectionLieuxAvecLeScope(scopeFiltre: FiltreLieuxDansScope): Prisma.Sql {
  switch (scopeFiltre.type) {
    case 'communes':
      return Prisma.sql`AND a.code_insee = ANY(${[...scopeFiltre.codesInsee]})`
    case 'departemental':
      return Prisma.sql`AND a.departement = ANY(${[...scopeFiltre.codes]})`
    case 'national':
      return Prisma.empty
    case 'reseau':
      return Prisma.sql`AND ${conditionLieuDesStructures(structuresDuReseau(scopeFiltre.id))}`
    case 'structure':
      return Prisma.sql`AND ${conditionLieuDeLaStructure(scopeFiltre.id)}`
    case 'structure_et_departements':
      return Prisma.sql`AND (a.departement = ANY(${[...scopeFiltre.codesCoportes]}) OR ${conditionLieuDeLaStructure(scopeFiltre.id)})`
  }
}

// Archivé = date de suppression renseignée (soft delete #1497) ; actif = non supprimé.
function buildFiltreStatut(statut: StatutLieux): Prisma.Sql {
  if (statut === 'archive') {
    return Prisma.sql`AND l.deleted_at IS NOT NULL`
  }
  return Prisma.sql`AND l.deleted_at IS NULL`
}
