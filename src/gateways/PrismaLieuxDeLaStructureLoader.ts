import { buildLieuxDansScopeCte, conditionLieuDeLaStructure } from './shared/lieuxDansScope'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

// « Lieu de ma structure » pour les droits de modification : même définition que le listing
// (conditionLieuDeLaStructure), tous les employeurs du lieu compris (#2092).
export class PrismaLieuxDeLaStructureLoader {
  // Lieu de la liste d'un utilisateur (actifs ou archivés) : même requête que la liste des lieux, pour que
  // voir et modifier ne divergent jamais (MIN-ADR-008).
  async estDansLaListe(lieuId: number, scopeFiltre: ScopeFiltre): Promise<boolean> {
    const resultats = await Promise.all(
      (['actif', 'archive'] as const).map(
        async (statut) =>
          prisma.$queryRaw<ReadonlyArray<Readonly<{ id: number }>>>`
          WITH ${buildLieuxDansScopeCte(scopeFiltre, statut)}
          SELECT id FROM lieux_dans_scope WHERE id = ${lieuId}
        `
      )
    )
    return resultats.some((lieux) => lieux.length > 0)
  }

  async estLieuDeLaStructure(lieuId: number, structureId: number): Promise<boolean> {
    const lieux = await prisma.$queryRaw<ReadonlyArray<Readonly<{ id: number }>>>`
      SELECT l.id FROM main.lieu_inclusion l
      WHERE l.id = ${lieuId} AND ${conditionLieuDeLaStructure(structureId)}
    `
    return lieux.length > 0
  }
}
