import { conditionLieuDesStructures } from './shared/lieuxDansScope'
import { structuresDuReseau } from './shared/structuresDuReseau'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { capitaliserMots } from '@/shared/lang'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

export type LieuCoopOption = Readonly<{
  label: string
  value: string
}>

// Refonte 2026 : "lieux coop" = main.lieu_inclusion (et plus main.structure
// legacy). Un lieu coop est un lieu ayant au moins une activite coop non
// supprimee (coop.activites.structure_id = lieu_inclusion.structure_coop_id).
// Pour le scope "structure", scopeFiltre.id refere a une SA.id : meme
// perimetre que la liste des lieux (conditionLieuDesStructures), un lieu
// quitte par la structure reste filtrable.
export class PrismaLieuxCoopLoader {
  async rechercher(recherche: string, scopeFiltre: ScopeFiltre): Promise<ReadonlyArray<LieuCoopOption>> {
    const rows = await prisma.$queryRaw<ReadonlyArray<LieuRow>>`
      SELECT l.id, l.nom, ad.code_postal, ad.nom_commune
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse ad ON ad.id = l.adresse_id
      WHERE l.nom IS NOT NULL
        AND l.nom ILIKE '%' || ${recherche} || '%'
        AND EXISTS (
          SELECT 1 FROM coop.activites a
          WHERE a.structure_id = l.structure_coop_id AND a.suppression IS NULL
        )
        AND ${conditionLieuDansLeScope(scopeFiltre)}
      ORDER BY l.nom
      LIMIT 20
    `
    return rows.map(versOption)
  }

  async recupererCoopIds(ids: ReadonlyArray<string>): Promise<ReadonlyArray<string>> {
    if (ids.length === 0) return []
    const rows = await prisma.$queryRaw<ReadonlyArray<{ structure_coop_id: string }>>`
      SELECT l.structure_coop_id
      FROM main.lieu_inclusion l
      WHERE l.id = ANY(ARRAY[${Prisma.join(ids.map(Number))}]::int[])
        AND l.structure_coop_id IS NOT NULL
    `
    return rows.map((row) => row.structure_coop_id)
  }

  async recupererParIds(ids: ReadonlyArray<string>): Promise<ReadonlyArray<LieuCoopOption>> {
    if (ids.length === 0) {
      return []
    }
    const rows = await prisma.$queryRaw<ReadonlyArray<LieuRow>>`
      SELECT l.id, l.nom, ad.code_postal, ad.nom_commune
      FROM main.lieu_inclusion l
      LEFT JOIN main.adresse ad ON ad.id = l.adresse_id
      WHERE l.id = ANY(ARRAY[${Prisma.join(ids.map(Number))}]::int[])
        AND l.nom IS NOT NULL
      ORDER BY l.nom
    `
    return rows.map(versOption)
  }
}

// Même périmètre que la liste des lieux (alias l = lieu, ad = son adresse).
function conditionLieuDansLeScope(scopeFiltre: ScopeFiltre): Prisma.Sql {
  switch (scopeFiltre.type) {
    case 'departemental':
      return Prisma.sql`ad.departement = ANY(${[...scopeFiltre.codes]})`
    case 'national':
      return Prisma.sql`TRUE`
    case 'reseau':
      return conditionLieuDesStructures(structuresDuReseau(scopeFiltre.id))
    case 'structure':
      return conditionLieuDesStructures(Prisma.sql`${scopeFiltre.id}`)
    case 'structure_et_departements':
      return Prisma.sql`(
        ad.departement = ANY(${[...scopeFiltre.codesCoportes]})
        OR ${conditionLieuDesStructures(Prisma.sql`${scopeFiltre.id}`)}
      )`
  }
}

function versOption(row: LieuRow): LieuCoopOption {
  const localisation =
    row.code_postal !== null && row.nom_commune !== null
      ? ` · ${row.code_postal} - ${capitaliserMots(row.nom_commune)}`
      : ''
  return { label: `${row.nom}${localisation}`, value: String(row.id) }
}

type LieuRow = Readonly<{
  code_postal: null | string
  id: number
  nom: string
  nom_commune: null | string
}>
