import { CommandHandler, ResultAsync } from '../CommandHandler'
import { GetGouvernanceRepository } from './shared/GouvernanceRepository'
import { ChoixContactData, CreateMembreRepository, GetMembreRepository } from './shared/MembreRepository'
import {
  CreateStructureRepository,
  GetStructureBySiretRepository,
  MettreAJourContactsStructureRepository,
  ModificationsContactsStructure,
} from './shared/StructureRepository'
import { TransactionRepository } from './shared/TransactionRepository'
import { GetUtilisateurRepository } from './shared/UtilisateurRepository'
import { GouvernanceUid } from '@/domain/Gouvernance'
import { MembreUid, Statut } from '@/domain/Membre'
import { MembreCandidat } from '@/domain/MembreCandidat'
import { StructureUid } from '@/domain/Structure'
import { BanGeocodingGateway } from '@/gateways/apiBan/BanGeocodingGateway'

export class AjouterUnMembre implements CommandHandler<Command> {
  readonly #banGeocodingGateway: BanGeocodingGateway
  readonly #gouvernanceRepository: GouvernanceRepository
  readonly #membreRepository: MembreRepository
  readonly #structureLisibleLoader: StructureLisibleLoader
  readonly #structureRepository: StructureRepository
  readonly #transactionRepository: TransactionRepository
  readonly #utilisateurRepository: UtilisateurRepository

  constructor(
    utilisateurRepository: UtilisateurRepository,
    gouvernanceRepository: GouvernanceRepository,
    membreRepository: MembreRepository,
    structureRepository: StructureRepository,
    transactionRepository: TransactionRepository,
    banGeocodingGateway: BanGeocodingGateway,
    structureLisibleLoader: StructureLisibleLoader
  ) {
    this.#utilisateurRepository = utilisateurRepository
    this.#gouvernanceRepository = gouvernanceRepository
    this.#membreRepository = membreRepository
    this.#structureRepository = structureRepository
    this.#transactionRepository = transactionRepository
    this.#banGeocodingGateway = banGeocodingGateway
    this.#structureLisibleLoader = structureLisibleLoader
  }

  async handle(command: Command): ResultAsync<Failure> {
    const gestionnaire = await this.#utilisateurRepository.get(command.uidGestionnaire)

    const gouvernance = await this.#gouvernanceRepository.get(new GouvernanceUid(command.uidGouvernance))

    if (!gouvernance.peutEtreGereePar(gestionnaire)) {
      return 'gestionnaireNePeutPasAjouterDeMembreDansLaGouvernance'
    }

    if (!(await this.#peutModifierLesContactsExistants(command))) {
      return 'contactsDeLaStructureNonModifiables'
    }

    // Enrichir l'adresse via l'API BAN avant la transaction
    const adresseEnrichie = await this.#banGeocodingGateway.geocoder({
      adresse: command.entreprise.adresse,
      codeInsee: command.entreprise.codeInsee,
    })

    // Utiliser une transaction pour garantir l'atomicité
    await this.#transactionRepository.transaction(async (tx) => {
      let structureId: number
      // Rechercher une structure existante avec ce SIRET
      const structureExistante = await this.#structureRepository.getBySiret(command.entreprise.siret, tx)

      if (structureExistante) {
        // Structure trouvée, utiliser son ID
        structureId = structureExistante.state.uid.value
      } else {
        // Créer une nouvelle structure dans la transaction avec l'adresse enrichie
        const nouvelleStructure = await this.#structureRepository.create(
          {
            adresse: command.entreprise.adresse,
            adresseEnrichie,
            categorieJuridique: command.entreprise.categorieJuridiqueCode,
            categorieJuridiqueLibelle: command.entreprise.categorieJuridiqueUniteLegale,
            codeInsee: command.entreprise.codeInsee,
            codePostal: command.entreprise.codePostal,
            commune: command.entreprise.commune,
            departementCode: gouvernance.state.departement.code,
            identifiantEtablissement: command.entreprise.siret,
            nom: command.entreprise.nom,
            nomVoie: command.entreprise.nomVoie,
            numeroVoie: command.entreprise.numeroVoie,
          },
          tx
        )
        structureId = nouvelleStructure.state.uid.value
      }

      if (command.contacts) {
        await this.#structureRepository.mettreAJourContacts(structureId, command.contacts, tx)
      }

      // Génération d'un UID unique pour le nouveau membre
      const nouveauMembreUid = new MembreUid(crypto.randomUUID())

      // Création d'un membre candidat
      const nouveauMembre = new MembreCandidat(
        nouveauMembreUid,
        command.entreprise.nom,
        new GouvernanceUid(command.uidGouvernance),
        new Statut('candidat'),
        new StructureUid(structureId)
      )

      // Créer le membre dans la même transaction
      await this.#membreRepository.create(
        nouveauMembre,
        command.entreprise,
        command.contact,
        command.contactTechnique,
        tx
      )
    })

    return 'OK'
  }

  // Les contacts existants d'une structure que le gestionnaire ne peut pas lire (MIN-ADR-009) ne sont ni
  // modifiés ni supprimés ; il peut toujours lui en ajouter.
  async #peutModifierLesContactsExistants(command: Command): Promise<boolean> {
    if (command.contacts === undefined) {
      return true
    }
    const { aModifier, aSupprimer } = command.contacts
    if (aModifier.length === 0 && aSupprimer.length === 0) {
      return true
    }
    const structureExistante = await this.#structureRepository.getBySiret(command.entreprise.siret)
    return structureExistante === null || this.#structureLisibleLoader.estLisible(structureExistante.state.uid.value)
  }
}

export interface StructureLisibleLoader {
  estLisible(structureId: number): Promise<boolean>
}

type Failure = 'contactsDeLaStructureNonModifiables' | 'gestionnaireNePeutPasAjouterDeMembreDansLaGouvernance'

type Command = Readonly<{
  contact?: ChoixContactData
  contacts?: ModificationsContactsStructure
  contactTechnique?: ChoixContactData
  entreprise: Readonly<{
    adresse: string
    categorieJuridiqueCode: string
    categorieJuridiqueUniteLegale: string
    codeInsee: string
    codePostal: string
    commune: string
    nom: string
    nomVoie: string
    numeroVoie: string
    siret: string
  }>
  uidGestionnaire: number
  uidGouvernance: string
}>

type UtilisateurRepository = GetUtilisateurRepository

type GouvernanceRepository = GetGouvernanceRepository

type MembreRepository = CreateMembreRepository & GetMembreRepository

type StructureRepository = CreateStructureRepository &
  GetStructureBySiretRepository &
  MettreAJourContactsStructureRepository
