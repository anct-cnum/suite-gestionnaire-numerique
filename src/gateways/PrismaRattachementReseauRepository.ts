import { journaliserTransaction } from './shared/journalisationMin'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { DetachementReseauRepository } from '@/use-cases/commands/DetacherUneStructureDUnReseau'
import { RattachementReseauRepository, TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'

// Contrat d'écriture MIN sur main.groupement_structure (table Flyway de l'entrepôt, V202) :
// rattachements « manuel » et détachements datés. La ligne d'une structure détachée est gardée,
// pour que l'import ne la rattache pas de nouveau (DS-ADR-005).
// Deux gestionnaires peuvent agir en même temps sur la même structure (#2442 RG12, #2444 RG10) : chaque écriture
// est conditionnelle et passe dans une transaction qui verrouille d'abord la ligne de la structure. Le second
// relit alors l'état laissé par le premier : il n'écrit rien et la journalisation ne lui attribue aucun changement.
export class PrismaRattachementReseauRepository implements DetachementReseauRepository, RattachementReseauRepository {
  async detacher(structureId: number, groupementId: number, date: Date): Promise<number> {
    return journaliserTransaction(prisma, async (tx) => {
      await verrouillerLaLigne(tx, structureId)
      const { count } = await tx.groupementStructureRecord.updateMany({
        data: { detacheLe: date },
        where: { detacheLe: null, groupementId, structureAdministrativeId: structureId },
      })
      return count
    })
  }

  async rattacherSiLibre(structureId: number, groupementId: number): Promise<boolean> {
    return journaliserTransaction(prisma, async (tx) => {
      await verrouillerLaLigne(tx, structureId)
      // Aucune ligne : création. Une insertion concurrente l'emporte, celle-ci est ignorée (aucune ligne renvoyée).
      const crees = await tx.groupementStructureRecord.createManyAndReturn({
        data: { groupementId, origine: 'manuel', structureAdministrativeId: structureId },
        skipDuplicates: true,
      })
      if (crees.length > 0) {
        return true
      }
      // Ligne existante : reprise seulement si la structure est détachée, c'est-à-dire libre.
      const { count } = await tx.groupementStructureRecord.updateMany({
        data: { detacheLe: null, groupementId, origine: 'manuel' },
        where: { detacheLe: { not: null }, structureAdministrativeId: structureId },
      })
      return count === 1
    })
  }

  async reseauActifDe(structureId: number): Promise<number | undefined> {
    const record = await prisma.groupementStructureRecord.findFirst({
      select: { groupementId: true },
      where: { detacheLe: null, structureAdministrativeId: structureId },
    })

    return record?.groupementId
  }

  async structureExiste(structureId: number): Promise<boolean> {
    const structure = await prisma.main_structure_administrative.findFirst({
      select: { id: true },
      where: { deleted_at: null, id: structureId },
    })

    return structure !== null
  }

  async typeDuGroupement(groupementId: number): Promise<TypeGroupement | undefined> {
    const groupement = await prisma.groupementRecord.findUnique({
      select: { type: true },
      where: { id: groupementId },
    })

    return groupement === null ? undefined : (groupement.type as TypeGroupement)
  }
}

async function verrouillerLaLigne(tx: Prisma.TransactionClient, structureId: number): Promise<void> {
  await tx.$queryRaw`
    SELECT 1 FROM main.groupement_structure WHERE structure_administrative_id = ${structureId} FOR UPDATE
  `
}
