import { deplacerNotionsDansTransaction, soumettreSoftDelete, sourceEstVide } from './shared/deplacerNotions'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { ResultAsync } from '@/use-cases/CommandHandler'
import {
  StructureTransfertRepository,
  TransfertNotions,
  TransfertNotionsFailure,
} from '@/use-cases/commands/TransfererNotionsStructure'

const DELAI_DE_TRANSACTION_MS = 300_000

// Transfert d'un sous-ensemble de notions d'une structure source vers une cible. S'appuie sur le
// moteur partagé `deplacerNotions` (mutations + gardes C1/C2), puis soft-delete la source si elle
// ne porte plus rien et journalise l'opération. La fusion réutilise le même moteur (cf.
// PrismaStructureFusionRepository) avec la totalité des notions.
export class PrismaStructureTransfertRepository implements StructureTransfertRepository {
  async transfererNotions(transfert: TransfertNotions): ResultAsync<TransfertNotionsFailure> {
    // Délai porté au-delà des 5 s par défaut : le repointage des activités coop (jusqu'à 56 000 lignes
    // pour une structure, triggers des compteurs coop) a fait dépasser 13 s à la fusion en prod.
    return prisma.$transaction(async (tx) => this.#transfererDansTransaction(tx, transfert), {
      timeout: DELAI_DE_TRANSACTION_MS,
    })
  }

  async #journaliser(
    tx: Prisma.TransactionClient,
    transfert: TransfertNotions,
    sourceSupprimee: boolean,
    referencesCoop: Readonly<Record<string, number>>
  ): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO audit.structure_merge_log
        (status, dag_id, task_id, winner_id, loser_id, moved_identifiers)
      VALUES (
        'SUCCESS', 'min-ui-transfert', ${String(transfert.parUtilisateur)},
        ${transfert.idCible}, ${transfert.idSource},
        ${JSON.stringify({ notions: transfert.notions, sourceSupprimee, ...referencesCoop })}::jsonb
      )
    `
  }

  async #transfererDansTransaction(
    tx: Prisma.TransactionClient,
    transfert: TransfertNotions
  ): ResultAsync<TransfertNotionsFailure> {
    const { idCible, idSource, notions, parUtilisateur } = transfert

    const resultat = await deplacerNotionsDansTransaction(tx, { idCible, idSource, notions })
    if (typeof resultat === 'string') {
      return resultat
    }

    const sourceSupprimee = await sourceEstVide(tx, idSource)
    if (sourceSupprimee) {
      await soumettreSoftDelete(tx, idSource, parUtilisateur)
    }
    await this.#journaliser(tx, transfert, sourceSupprimee, resultat.referencesCoop)

    return 'OK'
  }
}
