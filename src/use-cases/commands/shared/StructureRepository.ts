import { Prisma } from '../../../../prisma/generated/client'
import { Structure } from '@/domain/Structure'

export interface GetStructureBySiretRepository {
  getBySiret(siret: string, tx?: Prisma.TransactionClient): Promise<null | Structure>
}

export interface CreateStructureRepository {
  create(structure: StructureData, tx?: Prisma.TransactionClient): Promise<Structure>
}

export interface MettreAJourContactsStructureRepository {
  // Les modifications et suppressions ne s'appliquent qu'aux contacts rattachés à la structure.
  mettreAJourContacts(
    structureId: number,
    modifications: ModificationsContactsStructure,
    tx: Prisma.TransactionClient
  ): Promise<void>
}

export type ModificationsContactsStructure = Readonly<{
  aAjouter: ReadonlyArray<ContactStructure>
  aModifier: ReadonlyArray<ContactStructure & Readonly<{ id: number }>>
  aSupprimer: ReadonlyArray<number>
}>

export type StructureData = Readonly<{
  adresse: string
  adresseEnrichie?: AdresseEnrichie | null
  categorieJuridique?: string
  categorieJuridiqueLibelle: string
  codeInsee: string
  codePostal: string
  commune: string
  departementCode: string
  identifiantEtablissement: string
  nom: string
  nomVoie: string
  numeroVoie: string
}>

export interface ModifierNomStructureRepository {
  // null = structure introuvable.
  lireNomStructure(structureId: number): Promise<NomActuelStructure | null>
  // false = conflit d'unicité (siret, denomination_antenne).
  modifierNom(data: ModifierNomStructureData): Promise<boolean>
}

export type ModifierNomStructureData = Readonly<{
  // null = on efface l'override et on retombe sur le nom SIRENE.
  denominationAntenne: null | string
  structureId: number
}>

export type NomActuelStructure = Readonly<{
  // null = structure canonique (affiche le nom SIRENE).
  denominationAntenne: null | string
}>

export interface ModifierAdresseStructureRepository {
  // null = structure introuvable. Sert à refuser la modification d'une structure canonique.
  lireNomStructure(structureId: number): Promise<NomActuelStructure | null>
  // Re-pointe structure_administrative.adresse_id : on réutilise une adresse existante
  // (même clef_interop BAN) ou on en crée une nouvelle. On ne modifie JAMAIS une ligne adresse.
  rattacherAdresse(structureId: number, adresse: AdresseARattacher): Promise<void>
}

export interface MettreAJourStructureDepuisEntrepriseRepository {
  // Met à jour les champs légaux (données officielles API Entreprise) et re-pointe l'adresse
  // (réutilisation par clef_interop BAN ou création — on ne modifie jamais une ligne adresse).
  mettreAJourDepuisEntreprise(
    structureId: number,
    donneesLegales: DonneesLegalesEntreprise,
    adresse: AdresseARattacher
  ): Promise<void>
  structureExiste(structureId: number): Promise<boolean>
}

export type DonneesLegalesEntreprise = Readonly<{
  categorieJuridique: string
  codeActivitePrincipale: null | string
  denominationSirene: string
  siret: string
}>

export type AdresseARattacher = Readonly<{
  clefInterop: string
  codeBan: null | string
  codeInsee: string
  codePostal: string
  latitude: number
  longitude: number
  nomCommune: string
  nomVoie: null | string
  numeroVoie: null | number
  repetition: null | string
}>

export interface StructureRepository
  extends CreateStructureRepository, GetStructureBySiretEmployeuseRepository, GetStructureBySiretRepository {}

type ContactStructure = Readonly<{
  email: string
  fonction: string
  nom: string
  prenom: string
}>

interface GetStructureBySiretEmployeuseRepository {
  getBySiretEmployeuse(siret: string, tx?: Prisma.TransactionClient): Promise<null | Structure>
}

type AdresseEnrichie = Readonly<{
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
}>
