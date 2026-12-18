/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/require-await */
import { beforeEach, describe, expect, it } from 'vitest'

import { AjouterUnMembre, StructureLisibleLoader } from './AjouterUnMembre'
import { GetGouvernanceRepository } from './shared/GouvernanceRepository'
import {
  ChoixContactData,
  CreateMembreRepository,
  EntrepriseData,
  GetMembreRepository,
} from './shared/MembreRepository'
import {
  CreateStructureRepository,
  GetStructureBySiretRepository,
  MettreAJourContactsStructureRepository,
  ModificationsContactsStructure,
  StructureData,
} from './shared/StructureRepository'
import { TransactionRepository } from './shared/TransactionRepository'
import { GetUtilisateurRepository } from './shared/UtilisateurRepository'
import { Prisma } from '../../../prisma/generated/client'
import { Gouvernance, GouvernanceUid } from '@/domain/Gouvernance'
import { Membre, MembreUid, Statut } from '@/domain/Membre'
import { MembreCandidat } from '@/domain/MembreCandidat'
import { Structure, StructureUid } from '@/domain/Structure'
import { gouvernanceFactory, utilisateurFactory } from '@/domain/testHelper'
import { Utilisateur, UtilisateurUidState } from '@/domain/Utilisateur'
import { AdresseGeocodeReadModel, BanGeocodingGateway, GeocodageParams } from '@/gateways/apiBan/BanGeocodingGateway'

describe('ajouter un membre', () => {
  beforeEach(() => {
    spiedMembreCreated = null
    spiedEntrepriseData = undefined
    spiedStructureIdLinked = null
    spiedContactsMisAJour = null
    structureExistante = null
    structureLisible = true
    spiedStructureLue = null
  })

  it('étant donné une structure existante, quand un membre est créé avec des modifications de contacts, alors les contacts de la structure sont mis à jour', async () => {
    // GIVEN
    const siret = '12345678901234'
    structureExistante = { id: 123, identifiantEtablissement: siret }
    const contacts: ModificationsContactsStructure = {
      aAjouter: [{ email: 'nouveau@example.com', fonction: 'Chargée de mission', nom: 'Durand', prenom: 'Léa' }],
      aModifier: [{ email: 'modifie@example.com', fonction: 'Directeur', id: 7, nom: 'Dupont', prenom: 'Jean' }],
      aSupprimer: [8],
    }

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreRepositorySpy(),
      new StructureExistanteRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contacts,
      entreprise: {
        adresse: '123 rue de la Paix',
        categorieJuridiqueCode: '5710',
        categorieJuridiqueUniteLegale: 'SAS',
        codeInsee: '75101',
        codePostal: '75001',
        commune: 'Paris',
        nom: 'Entreprise Test',
        nomVoie: 'RUE DE LA PAIX',
        numeroVoie: '123',
        siret,
      },
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedStructureLue).toBe(123)
    expect(spiedContactsMisAJour).toStrictEqual({ modifications: contacts, structureId: 123 })
    expect(spiedMembreCreated).not.toBeNull()
  })

  it.each<Readonly<{ contacts: ModificationsContactsStructure; intention: string }>>([
    {
      contacts: {
        aAjouter: [],
        aModifier: [{ email: 'modifie@example.com', fonction: 'Directeur', id: 7, nom: 'Dupont', prenom: 'Jean' }],
        aSupprimer: [],
      },
      intention: 'modifier',
    },
    { contacts: { aAjouter: [], aModifier: [], aSupprimer: [8] }, intention: 'supprimer' },
  ])(
    'étant donné une structure existante hors du périmètre du gestionnaire, quand il veut $intention un de ses contacts, alors l’ajout du membre est refusé',
    async ({ contacts }) => {
      // GIVEN
      const siret = '12345678901234'
      structureExistante = { id: 123, identifiantEtablissement: siret }
      structureLisible = false

      const ajouterUnMembre = new AjouterUnMembre(
        new GestionnaireRepositorySpy(),
        new GouvernanceRepositorySpy(),
        new MembreRepositorySpy(),
        new StructureExistanteRepositorySpy(),
        new TransactionRepositorySpy(),
        new BanGeocodingGatewaySpy(),
        new StructureLisibleLoaderSpy()
      )

      // WHEN
      const result = await ajouterUnMembre.handle({
        contacts,
        entreprise: entreprise(siret),
        uidGestionnaire,
        uidGouvernance,
      })

      // THEN
      expect(result).toBe('contactsDeLaStructureNonModifiables')
      expect(spiedStructureLue).toBe(123)
      expect(spiedContactsMisAJour).toBeNull()
      expect(spiedMembreCreated).toBeNull()
    }
  )

  it('étant donné une structure existante hors du périmètre du gestionnaire, quand il lui ajoute des contacts, alors le membre est créé avec ces contacts', async () => {
    // GIVEN
    const siret = '12345678901234'
    structureExistante = { id: 123, identifiantEtablissement: siret }
    structureLisible = false
    const contacts: ModificationsContactsStructure = {
      aAjouter: [{ email: 'nouveau@example.com', fonction: 'Chargée de mission', nom: 'Durand', prenom: 'Léa' }],
      aModifier: [],
      aSupprimer: [],
    }

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreRepositorySpy(),
      new StructureExistanteRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contacts,
      entreprise: entreprise(siret),
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedContactsMisAJour).toStrictEqual({ modifications: contacts, structureId: 123 })
    expect(spiedMembreCreated).not.toBeNull()
  })

  it('étant donné aucune structure existante pour ce SIRET, quand un membre est créé avec des modifications de contacts, alors le périmètre n’est pas consulté', async () => {
    // GIVEN
    const siret = '98765432109876'
    structureLisible = false
    const contacts: ModificationsContactsStructure = { aAjouter: [], aModifier: [], aSupprimer: [8] }

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreRepositorySpy(),
      new StructureNouvelleRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contacts,
      entreprise: entreprise(siret),
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedStructureLue).toBeNull()
    expect(spiedMembreCreated).not.toBeNull()
  })

  it('étant donné une structure existante, quand un membre est créé sans modification de contacts, alors les contacts de la structure ne sont pas modifiés', async () => {
    // GIVEN
    const siret = '12345678901234'
    structureExistante = { id: 123, identifiantEtablissement: siret }

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreRepositorySpy(),
      new StructureExistanteRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    await ajouterUnMembre.handle({
      entreprise: {
        adresse: '123 rue de la Paix',
        categorieJuridiqueCode: '5710',
        categorieJuridiqueUniteLegale: 'SAS',
        codeInsee: '75101',
        codePostal: '75001',
        commune: 'Paris',
        nom: 'Entreprise Test',
        nomVoie: 'RUE DE LA PAIX',
        numeroVoie: '123',
        siret,
      },
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(spiedContactsMisAJour).toBeNull()
  })

  it('étant donné une gouvernance et une structure existante, quand un membre est créé avec un SIRET correspondant, alors le membre est lié à la structure existante', async () => {
    // GIVEN
    const siret = '12345678901234'
    structureExistante = { id: 123, identifiantEtablissement: siret }

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreAvecStructureRepositorySpy(),
      new StructureExistanteRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contact: {
        donnees: {
          email: 'contact@example.com',
          fonction: 'Directeur',
          nom: 'Dupont',
          prenom: 'Jean',
        },
        type: 'nouveau',
      },
      entreprise: {
        adresse: '123 rue de la Paix',
        categorieJuridiqueCode: '5710',
        categorieJuridiqueUniteLegale: 'SAS',
        codeInsee: '75101',
        codePostal: '75001',
        commune: 'Paris',
        nom: 'Entreprise Test',
        nomVoie: 'RUE DE LA PAIX',
        numeroVoie: '123',
        siret,
      },
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedStructureIdLinked).toBe(123)
    expect(spiedMembreCreated).not.toBeNull()
    expect(spiedEntrepriseData?.siret).toBe(siret)
  })

  it('étant donné une gouvernance et aucune structure existante, quand un membre est créé avec un SIRET, alors une nouvelle structure est créée et le membre y est lié', async () => {
    // GIVEN
    const siret = '98765432109876'
    structureExistante = null

    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreAvecNouvelleStructureRepositorySpy(),
      new StructureNouvelleRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contact: {
        donnees: {
          email: 'contact@example.com',
          fonction: 'Directeur',
          nom: 'Martin',
          prenom: 'Pierre',
        },
        type: 'nouveau',
      },
      entreprise: {
        adresse: '123 rue de la Paix',
        categorieJuridiqueCode: '5710',
        categorieJuridiqueUniteLegale: 'SAS',
        codeInsee: '75101',
        codePostal: '75001',
        commune: 'Paris',
        nom: 'Nouvelle Entreprise',
        nomVoie: 'RUE DE LA PAIX',
        numeroVoie: '123',
        siret,
      },
      uidGestionnaire,
      uidGouvernance,
    })

    // THEN
    expect(result).toBe('OK')
    expect(spiedStructureCreated).toStrictEqual({
      departementCode: '75',
      identifiantEtablissement: siret,
      nom: 'Nouvelle Entreprise',
    })
    expect(spiedMembreCreated).not.toBeNull()
    expect(spiedEntrepriseData?.siret).toBe(siret)
  })

  it("étant donné une gouvernance, quand un membre est créé par un gestionnaire qui n'a pas ce droit, alors une erreur est renvoyée", async () => {
    // GIVEN
    const ajouterUnMembre = new AjouterUnMembre(
      new GestionnaireAutreRepositorySpy(),
      new GouvernanceRepositorySpy(),
      new MembreRepositorySpy(),
      new StructureSansResultatRepositorySpy(),
      new TransactionRepositorySpy(),
      new BanGeocodingGatewaySpy(),
      new StructureLisibleLoaderSpy()
    )

    // WHEN
    const result = await ajouterUnMembre.handle({
      contact: {
        donnees: {
          email: 'contact@example.com',
          fonction: 'Directeur',
          nom: 'Test',
          prenom: 'Test',
        },
        type: 'nouveau',
      },
      entreprise: {
        adresse: '123 rue de la Paix',
        categorieJuridiqueCode: '5710',
        categorieJuridiqueUniteLegale: 'SAS',
        codeInsee: '75101',
        codePostal: '75001',
        commune: 'Paris',
        nom: 'Test',
        nomVoie: 'RUE DE LA PAIX',
        numeroVoie: '123',
        siret: '',
      },
      uidGestionnaire: 2,
      uidGouvernance,
    })

    // THEN
    expect(spiedMembreCreated).toBeNull()
    expect(result).toBe('gestionnaireNePeutPasAjouterDeMembreDansLaGouvernance')
  })
})

const uidGouvernance = 'gouvernanceFooId'
let structureLisible: boolean
let spiedStructureLue: null | number

function entreprise(siret: string): Parameters<AjouterUnMembre['handle']>[0]['entreprise'] {
  return {
    adresse: '123 rue de la Paix',
    categorieJuridiqueCode: '5710',
    categorieJuridiqueUniteLegale: 'SAS',
    codeInsee: '75101',
    codePostal: '75001',
    commune: 'Paris',
    nom: 'Entreprise Test',
    nomVoie: 'RUE DE LA PAIX',
    numeroVoie: '123',
    siret,
  }
}

class StructureLisibleLoaderSpy implements StructureLisibleLoader {
  async estLisible(structureId: number): Promise<boolean> {
    spiedStructureLue = structureId
    return Promise.resolve(structureLisible)
  }
}
const uidGestionnaire = 1
let spiedMembreCreated: Membre | null
let spiedEntrepriseData: EntrepriseData | undefined
let spiedStructureIdLinked: null | number
let spiedContactsMisAJour: { modifications: ModificationsContactsStructure; structureId: number } | null
let spiedStructureCreated: { departementCode: string; identifiantEtablissement: string; nom: string } | undefined
let structureExistante: { id: number; identifiantEtablissement: string } | null

class GouvernanceRepositorySpy implements GetGouvernanceRepository {
  async get(_: GouvernanceUid): Promise<Gouvernance> {
    return Promise.resolve(
      gouvernanceFactory({
        departement: {
          code: '75',
          codeRegion: '11',
          nom: 'Paris',
        },
        uid: uidGouvernance,
      })
    )
  }
}

class GestionnaireRepositorySpy implements GetUtilisateurRepository {
  async get(_: UtilisateurUidState['value']): Promise<Utilisateur> {
    return Promise.resolve(utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' }))
  }
}

class GestionnaireAutreRepositorySpy implements GetUtilisateurRepository {
  async get(_: UtilisateurUidState['value']): Promise<Utilisateur> {
    return Promise.resolve(utilisateurFactory({ codeOrganisation: '10', role: 'Gestionnaire département' }))
  }
}

class TransactionRepositorySpy implements TransactionRepository {
  async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    // Simule une transaction en exécutant directement la fonction
    return fn({} as Prisma.TransactionClient)
  }
}

class MembreRepositorySpy implements CreateMembreRepository, GetMembreRepository {
  async create(
    membre: Membre,
    entrepriseData: EntrepriseData,
    _?: ChoixContactData,
    __?: ChoixContactData,
    ___?: Prisma.TransactionClient
  ): Promise<void> {
    spiedMembreCreated = membre
    spiedEntrepriseData = entrepriseData
    return Promise.resolve()
  }

  async get(_uid: string, __?: Prisma.TransactionClient): Promise<Membre> {
    return Promise.resolve(
      new MembreCandidat(
        new MembreUid('test-uid'),
        'Test',
        new GouvernanceUid(uidGouvernance),
        new Statut('candidat'),
        new StructureUid(1)
      )
    )
  }
}

class MembreAvecStructureRepositorySpy extends MembreRepositorySpy {
  override async create(
    membre: Membre,
    entrepriseData: EntrepriseData,
    _?: ChoixContactData,
    __?: ChoixContactData,
    ___?: Prisma.TransactionClient
  ): Promise<void> {
    spiedMembreCreated = membre
    spiedEntrepriseData = entrepriseData

    // Simuler la recherche d'une structure existante par SIRET et lier le membre
    if (entrepriseData.siret && structureExistante) {
      spiedStructureIdLinked = structureExistante.id
      // Dans la vraie implémentation, on lierait le membre à la structure via structure_id
    }

    return Promise.resolve()
  }
}

class MembreAvecNouvelleStructureRepositorySpy extends MembreRepositorySpy {
  override async create(
    membre: Membre,
    entrepriseData: EntrepriseData,
    __?: ChoixContactData,
    _?: ChoixContactData,
    ___?: Prisma.TransactionClient
  ): Promise<void> {
    spiedMembreCreated = membre
    spiedEntrepriseData = entrepriseData

    // Simuler la création d'une nouvelle structure si SIRET fourni et aucune structure existante
    if (entrepriseData.siret && !structureExistante) {
      spiedStructureCreated = {
        departementCode: '75',
        identifiantEtablissement: entrepriseData.siret,
        nom: 'Nouvelle Entreprise',
      }
      spiedStructureIdLinked = 999 // ID de la nouvelle structure créée
    }

    return Promise.resolve()
  }
}

// Classes spy pour StructureRepository
class StructureExistanteRepositorySpy
  implements CreateStructureRepository, GetStructureBySiretRepository, MettreAJourContactsStructureRepository
{
  async create(_: StructureData, __?: Prisma.TransactionClient): Promise<Structure> {
    throw new Error('Ne devrait pas cr\u00e9er de structure dans ce cas')
  }

  async getBySiret(siret: string, __?: Prisma.TransactionClient): Promise<null | Structure> {
    if (structureExistante?.identifiantEtablissement === siret) {
      return Structure.create({
        departementCode: '75',
        identifiantEtablissement: siret,
        nom: 'Structure existante',
        uid: { value: structureExistante.id },
      })
    }
    return null
  }

  async mettreAJourContacts(
    structureId: number,
    modifications: ModificationsContactsStructure,
    _: Prisma.TransactionClient
  ): Promise<void> {
    spiedContactsMisAJour = { modifications, structureId }
    return Promise.resolve()
  }
}

class StructureNouvelleRepositorySpy
  implements CreateStructureRepository, GetStructureBySiretRepository, MettreAJourContactsStructureRepository
{
  async create(data: StructureData, __?: Prisma.TransactionClient): Promise<Structure> {
    spiedStructureCreated = {
      departementCode: data.departementCode,
      identifiantEtablissement: data.identifiantEtablissement,
      nom: data.nom,
    }
    return Structure.create({
      departementCode: data.departementCode,
      identifiantEtablissement: data.identifiantEtablissement,
      nom: data.nom,
      uid: { value: 999 },
    })
  }

  async getBySiret(_: string, __?: Prisma.TransactionClient): Promise<null | Structure> {
    return null // Aucune structure existante
  }

  async mettreAJourContacts(
    structureId: number,
    modifications: ModificationsContactsStructure,
    _: Prisma.TransactionClient
  ): Promise<void> {
    spiedContactsMisAJour = { modifications, structureId }
    return Promise.resolve()
  }
}

class StructureSansResultatRepositorySpy
  implements CreateStructureRepository, GetStructureBySiretRepository, MettreAJourContactsStructureRepository
{
  async create(_data: StructureData, __?: Prisma.TransactionClient): Promise<Structure> {
    throw new Error('Ne devrait pas cr\u00e9er de structure dans ce cas')
  }

  async getBySiret(_: string, __?: Prisma.TransactionClient): Promise<null | Structure> {
    return null
  }

  async mettreAJourContacts(
    _structureId: number,
    _modifications: ModificationsContactsStructure,
    __: Prisma.TransactionClient
  ): Promise<void> {
    throw new Error('Ne devrait pas mettre à jour de contacts dans ce cas')
  }
}

class BanGeocodingGatewaySpy implements BanGeocodingGateway {
  async geocoder(_params: GeocodageParams): Promise<AdresseGeocodeReadModel | null> {
    // Retourner des données mockées pour les tests
    return {
      banClefInterop: '75101_0001_00001',
      banCodeBan: 'mock-ban-id',
      banCodeInsee: '75101',
      banCodePostal: '75001',
      banLatitude: 48.8566,
      banLongitude: 2.3522,
      banNomCommune: 'Paris',
      banNomVoie: 'Rue de la Paix',
      banNumeroVoie: 123,
      banRepetition: null,
      score: 0.95,
      type: 'housenumber',
    }
  }
}
