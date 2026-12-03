import prisma from '../../prisma/prismaClient'
import { TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import {
  GroupementReadModel,
  GroupementResumeReadModel,
  GroupementsLoader,
  GroupementsReadModel,
  StructureDuReseauReadModel,
} from '@/use-cases/queries/RecupererLesGroupements'

export class PrismaGroupementsLoader implements GroupementsLoader {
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

  async groupements(): Promise<GroupementsReadModel> {
    return resumes()
  }
}

// Le nombre de structures ne compte que les rattachements actifs, structures supprimées exclues,
// comme la vue main.groupement_perimetre_structure.
async function resumes(id?: number): Promise<ReadonlyArray<GroupementResumeReadModel>> {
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
      )::int AS nombre_de_structures,
      COALESCE(
        (
          SELECT array_agg(COALESCE(r.nom, d.nom || ' (' || d.code || ')') ORDER BY COALESCE(r.nom, d.nom))
          FROM main.groupement_territoire t
          LEFT JOIN admin.region r ON r.code = t.region_code
          LEFT JOIN admin.departement d ON d.code = t.departement_code
          WHERE t.groupement_id = g.id
        ),
        ARRAY[]::text[]
      ) AS territoire
    FROM main.groupement g
    WHERE ${id ?? null}::int IS NULL OR g.id = ${id ?? null}::int
    ORDER BY g.nom
  `

  return records.map((record) => ({
    id: record.id,
    nom: record.nom,
    nombreDeStructures: record.nombre_de_structures,
    territoire: record.territoire,
    type: record.type,
  }))
}

type GroupementRecord = Readonly<{
  id: number
  nom: string
  nombre_de_structures: number
  territoire: ReadonlyArray<string>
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
