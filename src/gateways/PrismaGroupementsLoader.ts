import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import {
  CriteresDeRecherche,
  DepartementReadModel,
  GroupementReadModel,
  GroupementResumeReadModel,
  GroupementsLoader,
  GroupementsReadModel,
  ListeDesGroupementsLoader,
  ListeDesGroupementsReadModel,
  StructureDuReseauReadModel,
} from '@/use-cases/queries/RecupererLesGroupements'

export class PrismaGroupementsLoader implements GroupementsLoader, ListeDesGroupementsLoader {
  async groupement(id: number): Promise<GroupementReadModel | undefined> {
    const resume = (await resumes(id)).at(0)
    if (resume === undefined) {
      return undefined
    }

    const structures = await prisma.$queryRaw<ReadonlyArray<StructureRecord>>`
      SELECT
        sa.id,
        COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom,
        sa.siret,
        a.nom_commune AS commune,
        a.departement,
        gs.origine,
        gs.detache_le
      FROM main.groupement_structure gs
      JOIN main.structure_administrative sa ON sa.id = gs.structure_administrative_id AND sa.deleted_at IS NULL
      LEFT JOIN main.adresse a ON a.id = sa.adresse_id
      WHERE gs.groupement_id = ${id}
      ORDER BY nom, sa.id
    `

    return {
      ...resume,
      structures: structures.map((structure): StructureDuReseauReadModel => ({
        commune: structure.commune,
        departement: structure.departement,
        detacheLe: structure.detache_le,
        id: structure.id,
        nom: structure.nom ?? '',
        origine: structure.origine,
        siret: structure.siret,
      })),
    }
  }

  async groupements({ limite, page, recherche }: CriteresDeRecherche): Promise<GroupementsReadModel> {
    const nomNormalise = normaliser(Prisma.sql`g.nom`)
    const correspondALaRecherche = Prisma.sql`${nomNormalise} LIKE '%' || ${normaliser(recherche)} || '%'`

    const [compteurs] = await prisma.$queryRaw<ReadonlyArray<CompteursRecord>>`
      SELECT
        count(*) FILTER (WHERE g.type = 'grand_reseau')::int AS nombre_de_grands_reseaux,
        count(*) FILTER (WHERE g.type = 'hub')::int AS nombre_de_hubs,
        count(*) FILTER (WHERE ${correspondALaRecherche})::int AS total
      FROM main.groupement g
    `

    // Le périmètre vient de la vue de référence de l'entrepôt (DS-ADR-005), pour les deux types.
    const records = await prisma.$queryRaw<ReadonlyArray<GroupementDeLaListeRecord>>`
      SELECT
        g.id,
        g.nom,
        g.type,
        (
          SELECT count(*)
          FROM main.groupement_perimetre_structure gps
          WHERE gps.groupement_id = g.id
        )::int AS nombre_de_structures,
        (
          SELECT count(*)
          FROM min.utilisateur u
          WHERE u.groupement_id = g.id AND u.role = 'gestionnaire_groupement' AND NOT u.is_supprime
        )::int AS nombre_de_gestionnaires,
        sp.id AS structure_id,
        COALESCE(sp.denomination_antenne, sp.denomination_sirene) AS structure_nom,
        sp.siret AS structure_siret,
        COALESCE(
          (
            SELECT array_agg(r.nom ORDER BY r.nom)
            FROM main.groupement_territoire t
            JOIN admin.region r ON r.code = t.region_code
            WHERE t.groupement_id = g.id
          ),
          ARRAY[]::text[]
        ) AS territoire_regions,
        COALESCE(
          (
            SELECT json_agg(json_build_object('code', d.code, 'nom', d.nom) ORDER BY d.code)
            FROM main.groupement_territoire t
            JOIN admin.departement d ON d.code = t.departement_code
            WHERE t.groupement_id = g.id
          ),
          '[]'::json
        ) AS territoire_departements
      FROM main.groupement g
      LEFT JOIN main.structure_administrative sp ON sp.id = g.structure_porteuse_id
      WHERE ${correspondALaRecherche}
      ORDER BY ${nomNormalise}, g.id
      LIMIT ${limite} OFFSET ${page * limite}
    `

    return {
      groupements: records.map((record) => ({
        id: record.id,
        nom: record.nom,
        nombreDeGestionnaires: record.nombre_de_gestionnaires,
        nombreDeStructures: record.nombre_de_structures,
        structureDeRattachement:
          record.structure_id === null ? null : { nom: record.structure_nom, siret: record.structure_siret },
        territoire: { departements: record.territoire_departements, regions: record.territoire_regions },
        type: record.type,
      })),
      nombreDeGrandsReseaux: compteurs.nombre_de_grands_reseaux,
      nombreDeHubs: compteurs.nombre_de_hubs,
      total: compteurs.total,
    }
  }

  async listeDesGroupements(): Promise<ListeDesGroupementsReadModel> {
    return prisma.groupementRecord.findMany({
      orderBy: [{ nom: 'asc' }, { id: 'asc' }],
      select: { id: true, nom: true },
    })
  }
}

// Minuscules, sans accents, tirets et apostrophes (droite ou typographique) remplacés par des espaces.
// Une chaîne est passée en paramètre de la requête, une expression Prisma.Sql est insérée telle quelle.
function normaliser(expression: Prisma.Sql | string): Prisma.Sql {
  return Prisma.sql`public.unaccent(lower(translate(${expression}, '-''’', '   ')))`
}

// Le nombre de structures ne compte que les rattachements actifs, structures supprimées exclues,
// comme la vue main.groupement_perimetre_structure.
async function resumes(id: number): Promise<ReadonlyArray<GroupementResumeReadModel>> {
  const records = await prisma.$queryRaw<ReadonlyArray<GroupementRecord>>`
    SELECT
      g.id,
      g.nom,
      g.type,
      (
        SELECT count(*)
        FROM main.groupement_structure gs
        JOIN main.structure_administrative sa ON sa.id = gs.structure_administrative_id AND sa.deleted_at IS NULL
        WHERE gs.groupement_id = g.id AND gs.detache_le IS NULL
      )::int AS nombre_de_structures
    FROM main.groupement g
    WHERE g.id = ${id}
  `

  return records.map((record) => ({
    id: record.id,
    nom: record.nom,
    nombreDeStructures: record.nombre_de_structures,
    type: record.type,
  }))
}

type CompteursRecord = Readonly<{
  nombre_de_grands_reseaux: number
  nombre_de_hubs: number
  total: number
}>

type GroupementDeLaListeRecord = Readonly<{
  id: number
  nom: string
  nombre_de_gestionnaires: number
  nombre_de_structures: number
  structure_id: null | number
  structure_nom: null | string
  structure_siret: null | string
  territoire_departements: ReadonlyArray<DepartementReadModel>
  territoire_regions: ReadonlyArray<string>
  type: TypeGroupement
}>

type GroupementRecord = Readonly<{
  id: number
  nom: string
  nombre_de_structures: number
  type: TypeGroupement
}>

type StructureRecord = Readonly<{
  commune: null | string
  departement: null | string
  detache_le: Date | null
  id: number
  nom: null | string
  origine: 'import' | 'manuel'
  siret: null | string
}>
