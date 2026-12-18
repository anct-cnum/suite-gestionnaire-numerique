import { structuresDuReseau } from './shared/structuresDuReseau'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

export type StructureEmployeuseOption = Readonly<{
  label: string
  value: string
}>

// Refonte 2026 : `min.personne_enrichie.structure_employeuse_id` pointe
// désormais sur `main.structure_administrative.id` (cf V092 dataspace).
// Le nom exposé est COALESCE(denomination_antenne, denomination_sirene) :
// denomination_antenne permet de distinguer les "antennes" d'un grand
// réseau partageant le SIRET du siège (Emmaüs Connect, Reconnect, …).

export class PrismaStructuresEmployeusesCoopLoader {
  async rechercher(recherche: string, scopeFiltre: ScopeFiltre): Promise<ReadonlyArray<StructureEmployeuseOption>> {
    const rows = await prisma.$queryRaw<ReadonlyArray<StructureRow>>`
      SELECT DISTINCT sa.id, COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom
      FROM main.structure_administrative sa
      JOIN min.personne_enrichie pe ON pe.structure_employeuse_id = sa.id
      LEFT JOIN main.adresse ad ON ad.id = sa.adresse_id
      WHERE COALESCE(sa.denomination_antenne, sa.denomination_sirene) IS NOT NULL
        AND COALESCE(sa.denomination_antenne, sa.denomination_sirene) ILIKE '%' || ${recherche} || '%'
        AND ${conditionStructureDansLeScope(scopeFiltre)}
        AND pe.is_mediateur = true
        AND pe.coop_id IS NOT NULL
        AND pe.deleted_at IS NULL
        AND pe.aidant_connect_id IS NULL
      ORDER BY COALESCE(sa.denomination_antenne, sa.denomination_sirene)
      LIMIT 20
    `

    return rows.map((row) => ({ label: row.nom, value: String(row.id) }))
  }

  async recupererIdsDuReseau(groupementId: number): Promise<ReadonlyArray<string>> {
    const rows = await prisma.$queryRaw<ReadonlyArray<{ structure_administrative_id: number }>>`
      ${structuresDuReseau(groupementId)}
    `
    return rows.map((row) => String(row.structure_administrative_id))
  }

  async recupererParIds(ids: ReadonlyArray<string>): Promise<ReadonlyArray<StructureEmployeuseOption>> {
    if (ids.length === 0) return []

    const rows = await prisma.$queryRaw<ReadonlyArray<StructureRow>>`
      SELECT DISTINCT sa.id, COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom
      FROM main.structure_administrative sa
      WHERE sa.id = ANY(ARRAY[${Prisma.join(ids.map(Number))}]::int[])
        AND COALESCE(sa.denomination_antenne, sa.denomination_sirene) IS NOT NULL
      ORDER BY COALESCE(sa.denomination_antenne, sa.denomination_sirene)
    `
    return rows.map((row) => ({ label: row.nom, value: String(row.id) }))
  }
}

// Périmètre d'accès (alias sa = structure, ad = son adresse).
function conditionStructureDansLeScope(scopeFiltre: ScopeFiltre): Prisma.Sql {
  switch (scopeFiltre.type) {
    case 'departemental':
      return Prisma.sql`ad.departement = ANY(${[...scopeFiltre.codes]})`
    case 'national':
      return Prisma.sql`TRUE`
    case 'reseau':
      return Prisma.sql`sa.id IN (${structuresDuReseau(scopeFiltre.id)})`
    case 'structure':
      return Prisma.sql`sa.id = ${scopeFiltre.id}`
    case 'structure_et_departements':
      return Prisma.sql`(ad.departement = ANY(${[...scopeFiltre.codesCoportes]}) OR sa.id = ${scopeFiltre.id})`
  }
}

type StructureRow = Readonly<{
  id: number
  nom: string
}>
