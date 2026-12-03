import { CommandHandler, ResultAsync } from '../CommandHandler'
import {
  GetUtilisateurRepository,
  UpdateStructureUtilisateurRepository,
  UpdateUtilisateurRepository,
} from './shared/UtilisateurRepository'
import { TypologieRole } from '@/domain/Role'
import { UtilisateurFailure } from '@/domain/Utilisateur'
import { isOk } from '@/shared/lang'

export class ChangerMonRole implements CommandHandler<Command> {
  readonly #utilisateurRepository: UtilisateurRepository

  constructor(utilisateurRepository: UtilisateurRepository) {
    this.#utilisateurRepository = utilisateurRepository
  }

  async handle(command: Command): ResultAsync<Failure> {
    const utilisateurCourant = await this.#utilisateurRepository.get(command.uidUtilisateurCourant)
    const result = utilisateurCourant.changerRole(command.nouveauRole)
    if (isOk(result)) {
      await this.#utilisateurRepository.update(utilisateurCourant)
      // Un gestionnaire de groupement n'a pas de structure de rattachement : sa structure est celle
      // de son groupement (#2372). Sans cela, la structure du rôle précédent resterait active
      // (menu Mesure d'impact, gouvernances) pour un super admin qui change de rôle.
      if (command.nouveauRole === 'Gestionnaire groupement') {
        await this.#utilisateurRepository.updateStructure(command.uidUtilisateurCourant, null)
      }
    }

    return result
  }
}

type Failure = UtilisateurFailure

type Command = Readonly<{
  nouveauRole: TypologieRole
  uidUtilisateurCourant: number
}>

interface UtilisateurRepository
  extends GetUtilisateurRepository, UpdateStructureUtilisateurRepository, UpdateUtilisateurRepository {}
