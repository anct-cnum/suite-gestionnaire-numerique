import { journaliserTransaction } from './shared/journalisationMin'
import prisma from '../../prisma/prismaClient'
import { GroupementACreer, GroupementRepository } from '@/use-cases/commands/CreerUnGroupement'

// Contrat d'écriture MIN sur main.groupement et main.groupement_territoire (tables Flyway de l'entrepôt, V202) :
// création d'un groupement par un administrateur (#2464). Le groupement et son territoire sont écrits dans une même
// transaction. L'unicité du nom ignore majuscules, accents, tirets et apostrophes, comme la recherche de la liste :
// la contrainte groupement_nom_ukey ne voit que les doublons exacts. Un verrou de transaction sérialise les
// créations, pour que deux noms équivalents saisis en même temps ne passent pas tous les deux.
export class PrismaGroupementRepository implements GroupementRepository {
  async creerSiNomLibre({ nom, structureDeRattachementId, territoire, type }: GroupementACreer): Promise<boolean> {
    return journaliserTransaction(prisma, async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('main.groupement'))`
      const [{ pris }] = await tx.$queryRaw<ReadonlyArray<Readonly<{ pris: boolean }>>>`
        SELECT EXISTS (
          SELECT 1 FROM main.groupement
          WHERE public.unaccent(lower(translate(trim(nom), '-''’', '   ')))
            = public.unaccent(lower(translate(trim(${nom}), '-''’', '   ')))
        ) AS pris
      `
      if (pris) {
        return false
      }

      const { id } = await tx.groupementRecord.create({
        data: { nom, structurePorteuseId: structureDeRattachementId, type },
      })
      // createManyAndReturn et non createMany : l'identifiant de chaque ligne est relu, donc chaque ligne est journalisée
      if (territoire.regions.length + territoire.departements.length > 0) {
        await tx.groupementTerritoireRecord.createManyAndReturn({
          data: [
            ...territoire.regions.map((regionCode) => ({ groupementId: id, regionCode })),
            ...territoire.departements.map((departementCode) => ({ departementCode, groupementId: id })),
          ],
        })
      }

      return true
    })
  }

  async structureExiste(structureId: number): Promise<boolean> {
    const structure = await prisma.main_structure_administrative.findFirst({
      select: { id: true },
      where: { deleted_at: null, id: structureId },
    })

    return structure !== null
  }
}
