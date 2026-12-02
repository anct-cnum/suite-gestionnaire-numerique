import { CommandHandler, ResultAsync } from '../CommandHandler'
import { GetUtilisateurRepository, UpdateGroupementUtilisateurRepository } from './shared/UtilisateurRepository'
import { UtilisateurFailure } from '@/domain/Utilisateur'
import { isOk } from '@/shared/lang'

export class ChangerMonGroupement implements CommandHandler<Command> {
  readonly #utilisateurRepository: UtilisateurRepository

  constructor(utilisateurRepository: UtilisateurRepository) {
    this.#utilisateurRepository = utilisateurRepository
  }

  async handle(command: Command): ResultAsync<Failure> {
    const utilisateurCourant = await this.#utilisateurRepository.get(command.uidUtilisateurCourant)
    const result = utilisateurCourant.changerGroupement()
    if (isOk(result)) {
      await this.#utilisateurRepository.updateGroupement(command.uidUtilisateurCourant, command.nouvelIdGroupement)
    }

    return result
  }
}

type Failure = UtilisateurFailure

type Command = Readonly<{
  nouvelIdGroupement: number
  uidUtilisateurCourant: number
}>

interface UtilisateurRepository extends GetUtilisateurRepository, UpdateGroupementUtilisateurRepository {}
