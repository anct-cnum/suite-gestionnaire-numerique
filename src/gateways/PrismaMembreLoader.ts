import { structuresDuReseau } from './shared/structuresDuReseau'
import prisma from '../../prisma/prismaClient'
import { StructurePrefectureDuDepartementLoader } from '@/use-cases/commands/InviterUnUtilisateur'
import { MembreExistantLoader } from '@/use-cases/commands/RejoindreUneGouvernance'
import { DepartementsDuReseauLoader } from '@/use-cases/queries/PerimetreRechercheTerritoire'

export class PrismaMembreLoader
  implements DepartementsDuReseauLoader, MembreExistantLoader, StructurePrefectureDuDepartementLoader
{
  // Départements où un réseau a au moins une structure (adresse de la fiche), pour ses filtres
  // géographiques (#2372 RG8).
  async departementsDesStructuresDuReseau(groupementId: number): Promise<ReadonlyArray<string>> {
    const departements = await prisma.$queryRaw<ReadonlyArray<{ code: string }>>`
      SELECT DISTINCT a.departement AS code
      FROM main.structure_administrative sa
      JOIN main.adresse a ON a.id = sa.adresse_id
      WHERE sa.id IN (${structuresDuReseau(groupementId)})
        AND a.departement IS NOT NULL
      ORDER BY code
    `

    return departements.map((departement) => departement.code)
  }

  async existePourStructureDansGouvernance(structureId: number, codeDepartement: string): Promise<boolean> {
    const membre = await prisma.membreRecord.findFirst({
      select: {
        id: true,
      },
      where: {
        gouvernanceDepartementCode: codeDepartement,
        structureId,
      },
    })

    return membre !== null
  }

  async getDepartementCodeByStructureId(structureId: number): Promise<null | string> {
    const membre = await prisma.membreRecord.findFirst({
      select: {
        gouvernanceDepartementCode: true,
      },
      where: {
        statut: 'confirme',
        structureId,
      },
    })
    return membre?.gouvernanceDepartementCode ?? null
  }

  // Territoire d'un hub ; vide pour un grand réseau.
  async getDepartementsByGroupementId(groupementId: number): Promise<ReadonlyArray<string>> {
    const departements = await prisma.$queryRaw<ReadonlyArray<{ code: string }>>`
      SELECT departement_code AS code
      FROM main.groupement_departement
      WHERE groupement_id = ${groupementId}
      ORDER BY departement_code
    `

    return departements.map((departement) => departement.code)
  }

  async getDepartementsByRegionCode(codeRegion: string): Promise<ReadonlyArray<string>> {
    const departements = await prisma.departementRecord.findMany({
      orderBy: {
        code: 'asc',
      },
      select: {
        code: true,
      },
      where: {
        regionCode: codeRegion,
      },
    })

    return departements.map((departement) => departement.code)
  }

  async getToutesAppartenancesParStructureId(
    structureId: number
  ): Promise<ReadonlyArray<Readonly<{ codeDepartement: string; estCoporteur: boolean }>>> {
    const membres = await prisma.membreRecord.findMany({
      select: {
        gouvernanceDepartementCode: true,
        isCoporteur: true,
      },
      where: {
        statut: 'confirme',
        structureId,
      },
    })

    return membres.map((membre) => ({
      codeDepartement: membre.gouvernanceDepartementCode,
      estCoporteur: membre.isCoporteur,
    }))
  }

  async structurePrefectureDuDepartement(codeDepartement: string): Promise<null | number> {
    // Convention d'identifiant des membres de gouvernance : 'prefecture-<dept>' est la préfecture
    // du département. Un membre supprimé de la gouvernance reste une référence valide.
    const membre = await prisma.membreRecord.findUnique({
      select: {
        structureId: true,
      },
      where: {
        id: `prefecture-${codeDepartement}`,
      },
    })

    return membre?.structureId ?? null
  }
}
