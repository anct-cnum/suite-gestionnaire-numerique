import prisma from '../../prisma/prismaClient'
import { DetachementReseauRepository } from '@/use-cases/commands/DetacherUneStructureDUnReseau'
import {
  RattachementExistant,
  RattachementReseauRepository,
  TypeGroupement,
} from '@/use-cases/commands/RattacherUneStructureAUnReseau'

// Contrat d'écriture MIN sur main.groupement_structure (table Flyway de l'entrepôt, V202) :
// rattachements « manuel » et détachements datés. La ligne d'une structure détachée est gardée,
// pour que l'import ne la rattache pas de nouveau (DS-ADR-005).
export class PrismaRattachementReseauRepository implements DetachementReseauRepository, RattachementReseauRepository {
  async detacher(structureId: number, groupementId: number, date: Date): Promise<number> {
    const { count } = await prisma.groupementStructureRecord.updateMany({
      data: { detacheLe: date },
      where: { detacheLe: null, groupementId, structureAdministrativeId: structureId },
    })

    return count
  }

  async rattachementDe(structureId: number): Promise<RattachementExistant | undefined> {
    const record = await prisma.groupementStructureRecord.findUnique({
      where: { structureAdministrativeId: structureId },
    })

    return record === null ? undefined : { estDetache: record.detacheLe !== null, groupementId: record.groupementId }
  }

  async rattacher(structureId: number, groupementId: number): Promise<void> {
    await prisma.groupementStructureRecord.upsert({
      create: { groupementId, origine: 'manuel', structureAdministrativeId: structureId },
      update: { detacheLe: null, groupementId, origine: 'manuel' },
      where: { structureAdministrativeId: structureId },
    })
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
