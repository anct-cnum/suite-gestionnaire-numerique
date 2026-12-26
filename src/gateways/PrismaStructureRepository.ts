import { journaliserCreateBrut, journaliserTransaction } from './shared/journalisationMin'
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { Structure, StructureAdresse } from '@/domain/Structure'
import { ETAT_ADMINISTRATIF_CANONIQUE } from '@/shared/etatAdministratif'
import { ContactReferentRepository } from '@/use-cases/commands/ModifierContactReferentStructure'
import {
  AdresseARattacher,
  DonneesLegalesEntreprise,
  MettreAJourContactsStructureRepository,
  MettreAJourStructureDepuisEntrepriseRepository,
  ModificationsContactsStructure,
  ModifierAdresseStructureRepository,
  ModifierNomStructureData,
  ModifierNomStructureRepository,
  NomActuelStructure,
  StructureData,
  StructureRepository,
} from '@/use-cases/commands/shared/StructureRepository'

// Refonte 2026 : MIN écrit désormais dans main.structure_administrative (et
// non plus dans main.structure legacy). Les notions "lieu" (nom, typologies,
// horaires…) sont sur main.lieu_inclusion — MIN ne les crée pas ici.
// Le champ Structure.nom du domain est désormais alimenté depuis
// SA.denomination_sirene (compatibilité ascendante avec le contrat actuel).

export class PrismaStructureRepository
  implements
    ContactReferentRepository,
    MettreAJourContactsStructureRepository,
    MettreAJourStructureDepuisEntrepriseRepository,
    ModifierAdresseStructureRepository,
    ModifierNomStructureRepository,
    StructureRepository
{
  async ajouterContact(structureId: number, data: ContactStructureData): Promise<void> {
    const contact = await prisma.main_contact.create({
      data: {
        email: data.email,
        est_referent_fne: data.estReferentFNE,
        fonction: data.fonction,
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone,
      },
    })

    await prisma.contact_structure_administrative.create({
      data: {
        contact_id: contact.id,
        structure_administrative_id: structureId,
      },
    })
  }

  async create(data: StructureData, tx?: Prisma.TransactionClient): Promise<Structure> {
    // Si pas de transaction fournie, en créer une pour garantir l'atomicité
    if (!tx) {
      return journaliserTransaction(prisma, async (transaction) => this.createWithTransaction(data, transaction))
    }

    return this.createWithTransaction(data, tx)
  }

  async getBySiret(siret: string, tx?: Prisma.TransactionClient): Promise<null | Structure> {
    const client = tx ?? prisma
    // Un siège et ses antennes partagent le même SIRET : l'ordre garantit la même structure à chaque appel.
    const structure = await client.main_structure_administrative.findFirst({
      orderBy: { id: 'asc' },
      where: {
        siret,
      },
    })

    if (!structure) {
      return null
    }

    return Structure.create({
      departementCode: '', // structure_administrative n'a pas de departementCode direct
      identifiantEtablissement: structure.siret ?? '',
      nom: structure.denomination_antenne ?? structure.denomination_sirene ?? '',
      uid: { value: structure.id },
    })
  }

  async getBySiretEmployeuse(siret: string, tx?: Prisma.TransactionClient): Promise<null | Structure> {
    const client = tx ?? prisma

    // Refonte 2026 : une SA est "employeuse" si elle a au moins une
    // personne_affectations_emploi (la table dédiée — type implicite).
    const structure = await client.main_structure_administrative.findFirst({
      where: {
        personne_affectations_emploi: {
          some: {},
        },
        siret,
      },
    })

    if (!structure) {
      return null
    }

    return Structure.create({
      departementCode: '',
      identifiantEtablissement: structure.siret ?? '',
      nom: structure.denomination_antenne ?? structure.denomination_sirene ?? '',
      uid: { value: structure.id },
    })
  }

  async lireNomStructure(structureId: number): Promise<NomActuelStructure | null> {
    const structure = await prisma.main_structure_administrative.findUnique({
      select: { denomination_antenne: true },
      where: { id: structureId },
    })

    return structure === null ? null : { denominationAntenne: structure.denomination_antenne }
  }

  async mettreAJourContacts(
    structureId: number,
    { aAjouter, aModifier, aSupprimer }: ModificationsContactsStructure,
    tx: Prisma.TransactionClient
  ): Promise<void> {
    const rattacheALaStructure = {
      contact_structures: {
        some: {
          structure_administrative_id: structureId,
        },
      },
    }

    if (aSupprimer.length > 0) {
      await tx.main_contact.deleteMany({
        where: {
          ...rattacheALaStructure,
          id: { in: [...aSupprimer] },
        },
      })
    }

    for (const contact of aModifier) {
      await tx.main_contact.updateMany({
        data: {
          email: contact.email,
          fonction: contact.fonction,
          nom: contact.nom,
          prenom: contact.prenom,
        },
        where: {
          ...rattacheALaStructure,
          id: contact.id,
        },
      })
    }

    for (const contact of aAjouter) {
      const contactCree = await tx.main_contact.create({
        data: {
          email: contact.email,
          est_referent_fne: true,
          fonction: contact.fonction,
          nom: contact.nom,
          prenom: contact.prenom,
        },
      })
      await tx.contact_structure_administrative.create({
        data: {
          contact_id: contactCree.id,
          structure_administrative_id: structureId,
        },
      })
    }
  }

  async mettreAJourDepuisEntreprise(
    structureId: number,
    donneesLegales: DonneesLegalesEntreprise,
    adresse: AdresseARattacher
  ): Promise<void> {
    const adresseId = await this.trouverOuCreerAdresse(adresse)
    // L'API Sirene rejette les établissements inactifs : l'état administratif est donc
    // toujours celui d'un établissement actif.
    await prisma.main_structure_administrative.update({
      data: {
        adresse_id: adresseId,
        categorie_juridique: donneesLegales.categorieJuridique,
        // Code absent à l'INSEE (null) : undefined laisse le code déjà en base intact.
        code_activite_principale: donneesLegales.codeActivitePrincipale ?? undefined,
        denomination_sirene: donneesLegales.denominationSirene,
        edited_by: 'min',
        etat_administratif: ETAT_ADMINISTRATIF_CANONIQUE,
        siret: donneesLegales.siret,
      },
      where: { id: structureId },
    })
  }

  // L'écriture est bornée par la relation contact ↔ structure : un contact d'une autre
  // structure n'est jamais modifié, même si son identifiant est connu. Renvoie false dans ce cas.
  async modifierContact(structureId: number, contactId: number, data: ContactStructureData): Promise<boolean> {
    const { count } = await prisma.main_contact.updateMany({
      data: {
        email: data.email,
        est_referent_fne: data.estReferentFNE,
        fonction: data.fonction,
        nom: data.nom,
        prenom: data.prenom,
        telephone: data.telephone,
      },
      where: {
        contact_structures: {
          some: {
            structure_administrative_id: structureId,
          },
        },
        id: contactId,
      },
    })

    return count > 0
  }

  async modifierNom(data: ModifierNomStructureData): Promise<boolean> {
    try {
      await prisma.main_structure_administrative.update({
        data: { denomination_antenne: data.denominationAntenne },
        where: { id: data.structureId },
      })

      return true
    } catch (error: unknown) {
      // P2002 : conflit sur la contrainte UNIQUE (siret, denomination_antenne).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return false
      }
      throw error
    }
  }

  async rattacherAdresse(structureId: number, adresse: AdresseARattacher): Promise<void> {
    const adresseId = await this.trouverOuCreerAdresse(adresse)
    await prisma.main_structure_administrative.update({
      data: { adresse_id: adresseId },
      where: { id: structureId },
    })
  }

  async structureExiste(structureId: number): Promise<boolean> {
    const nombre = await prisma.main_structure_administrative.count({ where: { id: structureId } })
    return nombre > 0
  }

  // Même bornage que modifierContact : le contact n'est supprimé (et ses rattachements avec lui,
  // par cascade) que s'il appartient bien à la structure indiquée. Renvoie false sinon.
  async supprimerContact(structureId: number, contactId: number): Promise<boolean> {
    const { count } = await prisma.main_contact.deleteMany({
      where: {
        contact_structures: {
          some: {
            structure_administrative_id: structureId,
          },
        },
        id: contactId,
      },
    })

    return count > 0
  }

  async updateContactReferent(
    structureId: number,
    contactReferent: {
      email: string
      fonction: string
      nom: string
      prenom: string
      telephone: string
    }
  ): Promise<void> {
    await prisma.main_structure_administrative.update({
      data: {
        contact: {
          courriels: contactReferent.email,
          fonction: contactReferent.fonction,
          nom: contactReferent.nom,
          prenom: contactReferent.prenom,
          telephone: contactReferent.telephone,
        },
      },
      where: {
        id: structureId,
      },
    })
  }

  private async createWithTransaction(data: StructureData, client: Prisma.TransactionClient): Promise<Structure> {
    // Créer ou récupérer l'adresse
    const adresse = await this.getOrCreateAdresse(
      {
        adresseEnrichie: data.adresseEnrichie,
        codeInsee: data.codeInsee,
        codePostal: data.codePostal,
        commune: data.commune,
        nomVoie: data.nomVoie,
        numeroVoie: data.numeroVoie,
      },
      client
    )

    // MIN crée une structure_administrative (entité légale).
    // Les notions "lieu" (nom métier, typologies, horaires…) ne sont pas
    // créées ici — elles sont sur main.lieu_inclusion et hors scope MIN.
    const structure = await client.main_structure_administrative.create({
      data: {
        adresse_id: adresse.state.uid.value,
        categorie_juridique: data.categorieJuridique,
        denomination_sirene: data.nom,
        edited_by: 'min',
        siret: data.identifiantEtablissement,
      },
    })

    return Structure.create({
      departementCode: data.departementCode,
      identifiantEtablissement: structure.siret ?? '',
      nom: structure.denomination_antenne ?? structure.denomination_sirene ?? '',
      uid: { value: structure.id },
    })
  }

  private async getOrCreateAdresse(
    data: {
      adresseEnrichie?: {
        banClefInterop: string
        banCodeBan: null | string
        banCodeInsee: string
        banCodePostal: string
        banLatitude: number
        banLongitude: number
        banNomCommune: string
        banNomVoie: string
        banNumeroVoie: null | number
        banRepetition: null | string
      } | null
      codeInsee: string
      codePostal: string
      commune: string
      nomVoie: string
      numeroVoie: string
    },
    client: Prisma.TransactionClient
  ): Promise<StructureAdresse> {
    // Si on a des données enrichies, chercher par clef_interop BAN
    if (data.adresseEnrichie) {
      const existingAdresse = await client.adresse.findFirst({
        where: {
          clef_interop: data.adresseEnrichie.banClefInterop,
        },
      })

      if (existingAdresse) {
        return StructureAdresse.create({
          clefInterop: existingAdresse.clef_interop,
          codeBan: existingAdresse.code_ban,
          codeInsee: existingAdresse.code_insee,
          codePostal: existingAdresse.code_postal,
          departement: existingAdresse.departement,
          nomCommune: existingAdresse.nom_commune,
          nomVoie: existingAdresse.nom_voie,
          numeroVoie: existingAdresse.numero_voie,
          repetition: existingAdresse.repetition,
          uid: { value: existingAdresse.id },
        })
      }

      // Créer l'adresse enrichie avec géométrie PostGIS
      // Cast explicite : code_ban en uuid, coordonnées en double precision
      const result = await client.$queryRaw<Array<{ id: number }>>`
        INSERT INTO main.adresse (
          clef_interop, code_ban, code_insee, code_postal,
          nom_commune, nom_voie, numero_voie, repetition, geom
        ) VALUES (
          ${data.adresseEnrichie.banClefInterop},
          ${data.adresseEnrichie.banCodeBan}::uuid,
          ${data.adresseEnrichie.banCodeInsee},
          ${data.adresseEnrichie.banCodePostal},
          ${data.adresseEnrichie.banNomCommune},
          ${data.adresseEnrichie.banNomVoie},
          ${data.adresseEnrichie.banNumeroVoie},
          ${data.adresseEnrichie.banRepetition},
          public.ST_Point(${data.adresseEnrichie.banLongitude}::double precision, ${data.adresseEnrichie.banLatitude}::double precision, 4326)
        )
        RETURNING id
      `

      const adresseId = result[0].id
      await journaliserCreateBrut(client, 'main.adresse', adresseId)

      const adresseCreee = await client.adresse.findUnique({
        where: { id: adresseId },
      })

      if (!adresseCreee) {
        throw new Error("Erreur lors de la création de l'adresse géocodée")
      }

      return StructureAdresse.create({
        clefInterop: adresseCreee.clef_interop,
        codeBan: adresseCreee.code_ban,
        codeInsee: adresseCreee.code_insee,
        codePostal: adresseCreee.code_postal,
        departement: adresseCreee.departement,
        nomCommune: adresseCreee.nom_commune,
        nomVoie: adresseCreee.nom_voie,
        numeroVoie: adresseCreee.numero_voie,
        repetition: adresseCreee.repetition,
        uid: { value: adresseCreee.id },
      })
    }

    // Pas de données enrichies BAN : utiliser les données SIRENE de base
    // Chercher une adresse existante avec les mêmes critères
    const existingAdresse = await client.adresse.findFirst({
      where: {
        code_insee: data.codeInsee,
        code_postal: data.codePostal,
        nom_commune: data.commune,
        nom_voie: data.nomVoie,
        numero_voie: data.numeroVoie ? Number.parseInt(data.numeroVoie, 10) : null,
      },
    })

    if (existingAdresse) {
      return StructureAdresse.create({
        clefInterop: existingAdresse.clef_interop,
        codeBan: existingAdresse.code_ban,
        codeInsee: existingAdresse.code_insee,
        codePostal: existingAdresse.code_postal,
        departement: existingAdresse.departement,
        nomCommune: existingAdresse.nom_commune,
        nomVoie: existingAdresse.nom_voie,
        numeroVoie: existingAdresse.numero_voie,
        repetition: existingAdresse.repetition,
        uid: { value: existingAdresse.id },
      })
    }

    // Créer une adresse simple avec uniquement les données SIRENE
    // ⚠️ IMPORTANT : Les champs BAN restent NULL (clef_interop, code_ban, geom, repetition)
    const adresseCreee = await client.adresse.create({
      data: {
        // Données SIRENE uniquement
        code_insee: data.codeInsee,
        code_postal: data.codePostal,
        nom_commune: data.commune,
        nom_voie: data.nomVoie,
        numero_voie: data.numeroVoie ? Number.parseInt(data.numeroVoie, 10) : null,
        // Champs BAN NON remplis : clef_interop, code_ban, geom, repetition → NULL
      },
    })

    return StructureAdresse.create({
      clefInterop: adresseCreee.clef_interop,
      codeBan: adresseCreee.code_ban,
      codeInsee: adresseCreee.code_insee,
      codePostal: adresseCreee.code_postal,
      departement: adresseCreee.departement,
      nomCommune: adresseCreee.nom_commune,
      nomVoie: adresseCreee.nom_voie,
      numeroVoie: adresseCreee.numero_voie,
      repetition: adresseCreee.repetition,
      uid: { value: adresseCreee.id },
    })
  }

  // Re-pointage d'adresse : réutilise l'adresse de même clef_interop BAN si elle existe, sinon
  // crée une nouvelle ligne (avec géométrie PostGIS). On ne modifie jamais une ligne adresse.
  private async trouverOuCreerAdresse(adresse: AdresseARattacher): Promise<number> {
    const existante = await prisma.adresse.findFirst({
      where: { clef_interop: adresse.clefInterop },
    })
    if (existante) {
      return existante.id
    }

    const resultat = await prisma.$queryRaw<Array<{ id: number }>>`
      INSERT INTO main.adresse (
        clef_interop, code_ban, code_insee, code_postal,
        nom_commune, nom_voie, numero_voie, repetition, geom
      ) VALUES (
        ${adresse.clefInterop},
        ${adresse.codeBan}::uuid,
        ${adresse.codeInsee},
        ${adresse.codePostal},
        ${adresse.nomCommune},
        ${adresse.nomVoie},
        ${adresse.numeroVoie},
        ${adresse.repetition},
        public.ST_Point(${adresse.longitude}::double precision, ${adresse.latitude}::double precision, 4326)
      )
      RETURNING id
    `
    await journaliserCreateBrut(prisma, 'main.adresse', resultat[0].id)

    return resultat[0].id
  }
}

type ContactStructureData = Readonly<{
  email: string
  estReferentFNE: boolean
  fonction: string
  nom: string
  prenom: string
  telephone: string
}>
