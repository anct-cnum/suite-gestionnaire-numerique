// Stryker disable all
import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import { epochTime, epochTimePlusOneDay } from '@/shared/testHelper'
import { BesoinsPossible } from '@/use-cases/queries/shared/ActionReadModel'

export function utilisateurRecordFactory(
  override?: Partial<Prisma.UtilisateurRecordUncheckedCreateInput>
): Prisma.UtilisateurRecordUncheckedCreateInput {
  return {
    dateDeCreation: epochTime,
    derniereConnexion: epochTime,
    emailDeContact: 'martin.tartempion@example.net',
    inviteLe: epochTime,
    isBetaTesteur: false,
    isSuperAdmin: false,
    isSupprime: false,
    nom: 'Tartempion',
    prenom: 'Martin',
    role: 'gestionnaire_structure',
    ssoEmail: 'martin.tartempion@example.net',
    ssoId: 'userFooId',
    telephone: '0102030405',
    ...override,
  }
}

export function gouvernanceRecordFactory(
  override?: Partial<Prisma.GouvernanceRecordUncheckedCreateInput>
): Prisma.GouvernanceRecordUncheckedCreateInput {
  return {
    departementCode: '75',
    derniereEditionNoteDeContexte: null,
    editeurNoteDeContexteId: null,
    editeurNotePriveeId: null,
    noteDeContexte: null,
    // @ts-expect-error
    notePrivee: null,
    ...override,
  }
}

export function comiteRecordFactory(
  override?: Partial<Prisma.ComiteRecordUncheckedCreateInput>
): Prisma.ComiteRecordUncheckedCreateInput {
  return {
    commentaire: 'un commentaire',
    creation: epochTime,
    date: epochTime,
    derniereEdition: epochTime,
    editeurUtilisateurId: 1,
    frequence: 'annuelle',
    gouvernanceDepartementCode: '11',
    type: 'strategique',
    ...override,
  }
}

export async function creerUneRegion(
  override?: Partial<Prisma.RegionRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.regionRecord.create({
    data: regionRecordFactory(override),
  })
}

export async function creerUnDepartement(
  override?: Partial<Prisma.DepartementRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.departementRecord.create({
    data: departementRecordFactory(override),
  })
}

export async function creerUneStructure(
  override?: {
    adresse?: string
    codePostal?: string
    commune?: string
    departementCode?: string
    identifiantEtablissement?: string
    nom?: string
    type?: string
  } & Partial<Prisma.main_structure_administrativeUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  // Refonte 2026 : on cree desormais une main_structure_administrative (l'entite
  // legale) — main.structure legacy n'est plus ecrite par MIN. Le champ "nom"
  // des tests existants (souvent un nom de commune ou de structure) est mappe
  // vers denomination_sirene. Les notions "typologies" / "type" vivent
  // desormais sur lieu_inclusion (hors scope ici, cf [N12] doc dataspace).
  const { adresse, codePostal, commune, contact, departementCode, id, identifiantEtablissement, nom, ...rest } =
    override ?? {}
  // Le champ legacy `type` n'a plus de cible sur SA. On le destructure et l'ignore
  // pour preserver la signature historique.
  delete (rest as { type?: string }).type

  const defaults = {
    adresse: '3 BIS AVENUE CHARLES DE GAULLE',
    codePostal: '84200',
    commune: 'PARIS',
    contact: {
      email: 'manon.verminac@example.com',
      fonction: 'Chargée de mission',
      nom: 'Verninac',
      prenom: 'Manon',
      telephone: '0102030405',
    },
    id: 10,
    identifiantEtablissement: '41816609600069',
    nom: 'Solidarnum',
  }

  // Refonte 2026 : siret est UNIQUE sur main_structure_administrative (vs
  // composite (siret, nom, adresse_id) cote main.structure legacy). Pour
  // les tests qui creent plusieurs structures sans specifier de siret, on
  // derive un siret distinct a partir de l'id (ou de rest.siret).
  const idValue = id ?? defaults.id
  const siret =
    identifiantEtablissement ??
    rest.siret ??
    (id !== undefined ? String(idValue).padStart(14, '0') : defaults.identifiantEtablissement)
  const contactData = contact ?? defaults.contact
  const adresseComplete = adresse ?? defaults.adresse
  const cp = codePostal ?? defaults.codePostal
  const ville = commune ?? defaults.commune

  const finalContact = {
    ...contactData,
    adresse: adresseComplete,
    codePostal: cp,
    commune: ville,
  }

  let adresse_id: null | number | undefined = rest.adresse_id
  if (departementCode !== undefined && departementCode !== '' && adresse_id === undefined) {
    const codeCommune = '001'
    const code_insee = departementCode + codeCommune
    const nom_voie_unique = `${adresseComplete} - Dept ${departementCode}`

    let adresseRow = await client.adresse.findFirst({
      where: {
        code_insee,
        code_postal: cp,
        nom_commune: ville,
        nom_voie: nom_voie_unique,
      },
    })

    adresseRow ??= await client.adresse.create({
      data: {
        code_insee,
        code_postal: cp,
        nom_commune: ville,
        nom_voie: nom_voie_unique,
      },
    })

    adresse_id = adresseRow.id
  }

  await client.main_structure_administrative.create({
    data: {
      contact: finalContact,
      denomination_sirene: nom ?? defaults.nom,
      id: id ?? defaults.id,
      siret,
      ...rest,
      adresse_id,
    },
  })
}

export async function creerUnGroupement(
  override?: Partial<Prisma.GroupementRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.groupementRecord.create({
    data: groupementRecordFactory(override),
  })
}

export async function creerUnUtilisateur(
  override?: Partial<Prisma.UtilisateurRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.utilisateurRecord.create({
    data: utilisateurRecordFactory(override),
  })
}

export async function creerUneGouvernance(
  override?: Partial<Prisma.GouvernanceRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.gouvernanceRecord.create({
    data: gouvernanceRecordFactory(override),
  })
}

export async function creerUnComite(
  override?: Partial<Prisma.ComiteRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.comiteRecord.create({
    data: comiteRecordFactory(override),
  })
}

export async function creerUneFeuilleDeRoute(
  override?: Partial<Prisma.FeuilleDeRouteRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.feuilleDeRouteRecord.create({
    data: feuilleDeRouteRecordFactory(override),
  })
}

export async function creerUnDocumentDeFeuilleDeRoute(
  override?: Partial<Prisma.FeuilleDeRouteDocumentRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.feuilleDeRouteDocumentRecord.create({
    data: {
      chemin: 'user/fooId/feuille-de-route-fake.pdf',
      creation: epochTime,
      editeurUtilisateurId: 1,
      feuilleDeRouteId: 1,
      nom: 'feuille-de-route-fake.pdf',
      ...override,
    },
  })
}

export async function creerUneAction(
  override?: Partial<Prisma.ActionRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.actionRecord.create({
    data: actionRecordFactory(override),
  })
}

export async function creerUneDemandeDeSubvention(
  override?: Partial<Prisma.DemandeDeSubventionRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.demandeDeSubventionRecord.create({
    data: demandeDeSubventionRecordFactory(override),
  })
}

export async function creerUnBeneficiaireSubvention(
  override?: Partial<Prisma.BeneficiaireSubventionRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma
  await client.beneficiaireSubventionRecord.create({
    data: beneficiaireSubventionRecordFactory(override),
  })
}

let autoStructureIdCounter = 1000

export async function creerUnMembre(
  override?: Partial<Prisma.MembreRecordUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<void> {
  const client = tx ?? prisma

  // Si aucun structureId n'est fourni, créer automatiquement une structure
  if (override?.structureId === undefined) {
    autoStructureIdCounter += 1
    const structureId = autoStructureIdCounter
    const siret = `${structureId}`.padStart(14, '0')

    await creerUneStructure(
      {
        departementCode: override?.gouvernanceDepartementCode ?? '69',
        id: structureId,
        nom: 'Structure auto-générée',
        siret,
      },
      tx
    )

    await client.membreRecord.create({
      data: membreRecordFactory({ ...override, structureId }),
    })
  } else {
    await client.membreRecord.create({
      data: membreRecordFactory(override),
    })
  }
}

export async function creerUnContact(
  override?: Partial<Prisma.main_contactUncheckedCreateInput>,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? prisma
  const contact = await client.main_contact.create({
    data: contactRecordFactory(override),
  })
  return contact.id
}

export async function creerMembres(gouvernanceDepartementCode: string): Promise<void> {
  // Helper pour créer structure (avec sa catégorie juridique) + membre avec un nom spécifique
  async function creerMembreAvecNom(
    id: string,
    nom: string,
    categorieJuridique: CategorieJuridiqueDeTest,
    isCoporteur = false,
    statut = 'confirme'
  ): Promise<void> {
    autoStructureIdCounter += 1
    const structureId = autoStructureIdCounter
    const siret = `${structureId}`.padStart(14, '0')
    await creerUneCategorieJuridique(categorieJuridique)
    await creerUneStructure({
      categorie_juridique: categorieJuridique.code,
      departementCode: gouvernanceDepartementCode,
      id: structureId,
      nom,
      siret,
    })
    if (statut === 'confirme') {
      const contactId = await creerUnContact({ email: `${id}@example.com`, nom })
      await prisma.contact_structure_administrative.create({
        data: { contact_id: contactId, structure_administrative_id: structureId },
      })
    }
    await prisma.membreRecord.create({
      data: membreRecordFactory({
        gouvernanceDepartementCode,
        id,
        isCoporteur,
        statut,
        structureId,
      }),
    })
  }

  await creerMembreAvecNom(
    `commune-blabla-${gouvernanceDepartementCode}`,
    'Trévérien',
    categoriesJuridiques.commune,
    true
  )
  await creerMembreAvecNom(`commune-94028-${gouvernanceDepartementCode}`, 'Créteil', categoriesJuridiques.commune, true)
  await creerMembreAvecNom(`epci-241927201-${gouvernanceDepartementCode}`, 'CA Tulle Agglo', categoriesJuridiques.epci)
  await creerMembreAvecNom(
    `epci-200072056-${gouvernanceDepartementCode}`,
    'CC Porte du Jura',
    categoriesJuridiques.epci,
    true
  )
  await creerMembreAvecNom(
    `structure-38012986643097-${gouvernanceDepartementCode}`,
    'Orange',
    categoriesJuridiques.entreprise,
    true
  )
  await creerMembreAvecNom(`prefecture-${gouvernanceDepartementCode}`, 'Rhône', categoriesJuridiques.prefecture, true)
  await creerMembreAvecNom(`departement-69-${gouvernanceDepartementCode}`, 'Rhône', categoriesJuridiques.departement)
  await creerMembreAvecNom(`region-53-${gouvernanceDepartementCode}`, 'Bretagne', categoriesJuridiques.sgar, true)
  await creerMembreAvecNom(`region-11-${gouvernanceDepartementCode}`, 'Île-de-France', categoriesJuridiques.sgar)
  await creerMembreAvecNom(
    `commune-110-${gouvernanceDepartementCode}`,
    'Pipriac',
    categoriesJuridiques.sgar,
    false,
    'candidat'
  )
  await creerMembreAvecNom(
    `commune-112-${gouvernanceDepartementCode}`,
    'Rennes',
    categoriesJuridiques.sgar,
    false,
    'candidat'
  )
  await creerMembreAvecNom(`commune-111-${gouvernanceDepartementCode}`, 'Rennes', categoriesJuridiques.sgar)
  await creerMembreAvecNom(`commune-113-${gouvernanceDepartementCode}`, 'Pipriac', categoriesJuridiques.sgar, false)
}

type CategorieJuridiqueDeTest = Readonly<{ code: string; nom: string }>

export const categoriesJuridiques = {
  commune: { code: '7210', nom: 'Commune et commune nouvelle' },
  departement: { code: '7220', nom: 'Département' },
  entreprise: { code: '5710', nom: 'SAS, société par actions simplifiée' },
  epci: { code: '7346', nom: 'Communauté de communes' },
  prefecture: { code: '7172', nom: 'Service déconcentré de l’État à compétence (inter) départementale' },
  sgar: { code: '7171', nom: 'Service déconcentré de l’État à compétence (inter) régionale' },
} as const satisfies Record<string, CategorieJuridiqueDeTest>

// Jeu de membres pour les indicateurs du tableau de bord des gouvernances (69, 75 et 13) :
// - une commune membre de deux gouvernances, coporteuse dans l'une ;
// - un EPCI membre confirmé ; un département seulement candidat ; une région supprimée ;
// - deux préfectures coporteuses (services de l'État) ; une association coporteuse ;
// - une entreprise et une structure sans catégorie juridique membres confirmés.
export async function creerDesMembresPourLesIndicateursDeGouvernance(): Promise<void> {
  await creerUneRegion({ code: '84' })
  for (const code of ['13', '69', '75']) {
    await creerUnDepartement({ code, regionCode: '84' })
    await creerUneGouvernance({ departementCode: code })
  }

  async function creerStructure(id: number, categorieJuridique?: CategorieJuridiqueDeTest): Promise<void> {
    if (categorieJuridique !== undefined) {
      await creerUneCategorieJuridique(categorieJuridique)
    }
    await creerUneStructure({ categorie_juridique: categorieJuridique?.code, id })
  }

  await creerStructure(9001, categoriesJuridiques.commune)
  await creerStructure(9002, categoriesJuridiques.epci)
  await creerStructure(9003, categoriesJuridiques.departement)
  await creerStructure(9004, { code: '7230', nom: 'Région' })
  await creerStructure(9005, categoriesJuridiques.prefecture)
  await creerStructure(9006, categoriesJuridiques.prefecture)
  await creerStructure(9007, { code: '9220', nom: 'Association déclarée' })
  await creerStructure(9008, categoriesJuridiques.entreprise)
  await creerStructure(9009)

  await creerUnMembre({ gouvernanceDepartementCode: '69', id: 'commune-9001-69', structureId: 9001 })
  await creerUnMembre({ gouvernanceDepartementCode: '75', id: 'commune-9001-75', isCoporteur: true, structureId: 9001 })
  await creerUnMembre({ gouvernanceDepartementCode: '69', id: 'epci-9002-69', structureId: 9002 })
  await creerUnMembre({
    gouvernanceDepartementCode: '69',
    id: 'departement-9003-69',
    isCoporteur: true,
    statut: 'candidat',
    structureId: 9003,
  })
  await creerUnMembre({
    dateSuppression: epochTime,
    gouvernanceDepartementCode: '69',
    id: 'region-9004-69',
    isCoporteur: true,
    structureId: 9004,
  })
  await creerUnMembre({ gouvernanceDepartementCode: '69', id: 'prefecture-69', isCoporteur: true, structureId: 9005 })
  await creerUnMembre({ gouvernanceDepartementCode: '13', id: 'prefecture-13', isCoporteur: true, structureId: 9006 })
  await creerUnMembre({
    gouvernanceDepartementCode: '69',
    id: 'structure-9007-69',
    isCoporteur: true,
    structureId: 9007,
  })
  await creerUnMembre({ gouvernanceDepartementCode: '75', id: 'structure-9008-75', structureId: 9008 })
  await creerUnMembre({ gouvernanceDepartementCode: '75', id: 'structure-9009-75', structureId: 9009 })
}

export async function creerUneEnveloppeFinancement(
  override?: Partial<Prisma.EnveloppeFinancementRecordUncheckedCreateInput>
): Promise<void> {
  await prisma.enveloppeFinancementRecord.create({
    data: enveloppeFinancementRecordFactory(override),
  })
}

export async function creerUnCoFinancement(
  override?: Partial<Prisma.CoFinancementRecordUncheckedCreateInput>
): Promise<void> {
  await prisma.coFinancementRecord.create({
    data: coFinancementRecordFactory(override),
  })
}

export async function creerUnPorteurAction(
  override?: Partial<Prisma.PorteurActionRecordUncheckedCreateInput>
): Promise<void> {
  await prisma.porteurActionRecord.create({
    data: porteurActionRecordFactory(override),
  })
}

export async function creerUnePersonne(override?: Partial<Prisma.personneUncheckedCreateInput>): Promise<number> {
  const personne = await prisma.personne.create({
    data: personneFactory(override),
    select: { id: true },
  })
  return personne.id
}

export async function creerUnePersonneAffectation(override: PersonneAffectationOverride): Promise<void> {
  // On dispatche selon `type` :
  //  - 'structure_emploi' -> personne_affectations_emploi (SA)
  //  - 'lieu_activite'    -> personne_affectations_lieu (lieu_inclusion)
  // Pour 'lieu_activite', on materialise un lieu_inclusion (id = SA id pour
  // simplifier) ; le lien lieu ↔ SA via l'asso a ete supprime (#1711).
  const { est_active = true, personne_id, source = 'coop', structure_id, type } = override

  if (type === 'structure_emploi') {
    await prisma.main_personne_affectations_emploi.create({
      data: {
        est_active,
        personne_id,
        source,
        structure_administrative_id: structure_id,
      },
    })
    return
  }

  // Materialise lieu_inclusion si absent (id = SA id pour simplifier).
  const lieuExistant = await prisma.main_lieu_inclusion.findUnique({ where: { id: structure_id } })
  if (!lieuExistant) {
    await prisma.main_lieu_inclusion.create({
      data: { id: structure_id, nom: `Lieu auto ${String(structure_id)}` },
    })
  }
  await prisma.main_personne_affectations_lieu.create({
    data: {
      est_active,
      lieu_id: structure_id,
      personne_id,
      source,
    },
  })
}

export function feuilleDeRouteRecordFactory(
  override?: Partial<Prisma.FeuilleDeRouteRecordUncheckedCreateInput>
): Prisma.FeuilleDeRouteRecordUncheckedCreateInput {
  return {
    creation: epochTime,
    derniereEdition: epochTime,
    gouvernanceDepartementCode: '69',
    nom: 'Feuille de route 69',
    oldUUID: null,
    perimetreGeographique: 'departemental',
    porteurId: null,
    ...override,
  }
}

export function actionRecordFactory(
  override?: Partial<Prisma.ActionRecordUncheckedCreateInput>
): Prisma.ActionRecordUncheckedCreateInput {
  return {
    besoins: [BesoinsPossible.ETABLIR_UN_DIAGNOSTIC_TERRITORIAL, BesoinsPossible.STRUCTURER_UN_FONDS],
    budgetGlobal: 0,
    contexte: "Contexte de l'action",
    createurId: 1,
    creation: epochTime,
    dateDeDebut: epochTime,
    dateDeFin: epochTimePlusOneDay,
    derniereModification: epochTime,
    description: "Description détaillée de l'action",
    feuilleDeRouteId: 1,
    nom: 'Action test',
    ...override,
  }
}

// Enum coop.thematique (schéma de l'appli Coop, hors migrations Prisma), valeurs réelles en snake_case.
// Partagé par les fichiers de tests qui matérialisent coop.activites, pour que la colonne thematiques
// ait la même forme quel que soit le fichier qui crée la table en premier.
export async function creerLeTypeThematiqueCoop(): Promise<void> {
  await prisma.$executeRaw`CREATE SCHEMA IF NOT EXISTS coop`
  await prisma.$executeRaw`DO $$ BEGIN
    CREATE TYPE coop.thematique AS ENUM (
      'diagnostic_numerique', 'prendre_en_main_du_materiel', 'maintenance_de_materiel',
      'gere_ses_contenus_numeriques', 'navigation_sur_internet', 'email', 'bureautique', 'reseaux_sociaux',
      'sante', 'banque_et_achats_en_ligne', 'entrepreneuriat', 'insertion_professionnelle', 'securite_numerique',
      'parentalite', 'scolarite_et_numerique', 'creer_avec_le_numerique', 'culture_numerique',
      'intelligence_artificielle', 'aide_aux_demarches_administratives', 'papiers_elections_citoyennete',
      'famille_scolarite', 'social_sante', 'travail_formation', 'logement', 'transports_mobilite',
      'argent_impots', 'justice', 'etrangers_europe', 'loisirs_sports_culture', 'associations'
    );
  EXCEPTION WHEN duplicate_object THEN NULL; END $$`
}

// coop.activites (schéma de l'appli Coop, hors migrations Prisma) : on matérialise les colonnes lues
// par les loaders d'activités. D'autres fichiers de tests matérialisent la même table
// (PrismaStatistiquesCoopLoader, PrismaTagsCoopLoader, PrismaDonneesStructureLoader) : même forme
// (id uuid), colonnes complétées par ALTER quel que soit l'ordre. À appeler hors transaction (la table
// persiste entre fichiers), sous le verrou consultatif 420001.
export async function materialiserLesActivitesCoop(): Promise<void> {
  await creerLeTypeThematiqueCoop()
  await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS coop.activites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    date date,
    suppression timestamp,
    accompagnements_count integer,
    structure_employeuse_id uuid
  )`
  await prisma.$executeRaw`ALTER TABLE coop.activites
    ADD COLUMN IF NOT EXISTS structure_id uuid,
    ADD COLUMN IF NOT EXISTS lieu_code_insee text,
    ADD COLUMN IF NOT EXISTS thematiques coop.thematique[],
    ADD COLUMN IF NOT EXISTS structure_employeuse_main_id integer`
}

// Activité coop non supprimée par défaut, dans la transaction du test.
export async function creerUneActiviteCoop(
  activite: Readonly<{
    accompagnements?: number
    lieuCodeInsee?: string
    lieuCoopId?: string
    structureEmployeuseId: number
    supprimee?: boolean
    thematiques?: ReadonlyArray<string>
  }>
): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO coop.activites
      (date, accompagnements_count, lieu_code_insee, structure_id, structure_employeuse_main_id, thematiques, suppression)
    VALUES (
      '2026-01-15',
      ${activite.accompagnements ?? 1},
      ${activite.lieuCodeInsee ?? null},
      ${activite.lieuCoopId ?? null}::uuid,
      ${activite.structureEmployeuseId},
      ${[...(activite.thematiques ?? [])]}::text[]::coop.thematique[],
      ${activite.supprimee === true ? Prisma.sql`'2026-02-01'::timestamp` : Prisma.sql`NULL`}
    )
  `
}

// Lieu d'inclusion connu de la Coop (structure_coop_id déterministe, dérivé de l'id), adresse dans la
// commune donnée. Retourne l'identifiant coop du lieu, à porter par coop.activites.structure_id.
export async function creerUnLieuCoop(lieuId: number, codeInsee: string): Promise<string> {
  const adresse = await prisma.adresse.create({
    data: { code_insee: codeInsee, code_postal: '00000', nom_commune: 'Commune', nom_voie: `Voie ${lieuId}` },
  })
  const lieuCoopId = `00000000-0000-4000-8000-${String(lieuId).padStart(12, '0')}`
  await prisma.main_lieu_inclusion.create({
    data: { adresse_id: adresse.id, id: lieuId, nom: `Lieu ${lieuId}`, structure_coop_id: lieuCoopId },
  })
  return lieuCoopId
}

// Simule le schéma coop post-bascule ADR-002 (colonnes int dual-write) : tables minimales sans FK
// (les vraies vivent côté coop) — seules les colonnes détectées par le repointage comptent. Deux
// activités et un emploi pointent `structureId`. À appeler sous le verrou consultatif 420001, que
// tiennent les fichiers de tests qui matérialisent le schéma coop.
export async function creerSchemaCoopPostBascule(structureId: number): Promise<void> {
  await prisma.$executeRaw`CREATE SCHEMA IF NOT EXISTS coop`
  // D'autres tests (PrismaStatistiquesCoopLoader, PrismaDonneesStructureLoader) matérialisent aussi
  // coop.activites, avec une autre forme (id uuid) : on repart de tables propres quel que soit l'ordre.
  await prisma.$executeRaw`DROP TABLE IF EXISTS coop.activites CASCADE`
  await prisma.$executeRaw`DROP TABLE IF EXISTS coop.employes_structures CASCADE`
  await prisma.$executeRaw`CREATE TABLE coop.activites (id serial PRIMARY KEY, structure_employeuse_main_id integer)`
  await prisma.$executeRaw`CREATE TABLE coop.employes_structures (id serial PRIMARY KEY, structure_main_id integer)`
  await prisma.$executeRaw`INSERT INTO coop.activites (structure_employeuse_main_id) VALUES (${structureId}), (${structureId})`
  await prisma.$executeRaw`INSERT INTO coop.employes_structures (structure_main_id) VALUES (${structureId})`
}

export async function referencesCoopVers(structureId: number): Promise<Record<string, number>> {
  const lignes = await prisma.$queryRaw<Array<{ activites: bigint; employes: bigint }>>`
    SELECT
      (SELECT count(*) FROM coop.activites WHERE structure_employeuse_main_id = ${structureId}) AS activites,
      (SELECT count(*) FROM coop.employes_structures WHERE structure_main_id = ${structureId}) AS employes
  `
  const ligne = lignes[0]

  return { activites: Number(ligne.activites), employesStructures: Number(ligne.employes) }
}

// createMany + skipDuplicates (une seule requête) plutôt qu'upsert : Prisma exécute ce
// dernier dans sa propre transaction, dont le COMMIT validerait celle ouverte par le test
async function creerUneCategorieJuridique(categorieJuridique: CategorieJuridiqueDeTest): Promise<void> {
  await prisma.categories_juridiques.createMany({
    data: [{ code: categorieJuridique.code, niveau: 3, nom: categorieJuridique.nom }],
    skipDuplicates: true,
  })
}

function regionRecordFactory(
  override?: Partial<Prisma.RegionRecordUncheckedCreateInput>
): Prisma.RegionRecordUncheckedCreateInput {
  return {
    code: '11',
    nom: 'Île-de-France',
    ...override,
  }
}

function departementRecordFactory(
  override?: Partial<Prisma.DepartementRecordUncheckedCreateInput>
): Prisma.DepartementRecordUncheckedCreateInput {
  return {
    code: '75',
    nom: 'Paris',
    regionCode: '11',
    ...override,
  }
}

function groupementRecordFactory(
  override?: Partial<Prisma.GroupementRecordUncheckedCreateInput>
): Prisma.GroupementRecordUncheckedCreateInput {
  return {
    id: 10,
    nom: 'Hubikoop',
    type: 'hub',
    ...override,
  }
}

function demandeDeSubventionRecordFactory(
  override?: Partial<Prisma.DemandeDeSubventionRecordUncheckedCreateInput>
): Prisma.DemandeDeSubventionRecordUncheckedCreateInput {
  return {
    actionId: 1,
    createurId: 1,
    creation: epochTime,
    derniereModification: epochTime,
    enveloppeFinancementId: 1,
    statut: 'deposee',
    subventionDemandee: 0,
    subventionEtp: undefined,
    subventionPrestation: undefined,
    ...override,
  }
}

function enveloppeFinancementRecordFactory(
  override?: Partial<Prisma.EnveloppeFinancementRecordUncheckedCreateInput>
): Prisma.EnveloppeFinancementRecordUncheckedCreateInput {
  return {
    dateDeDebut: epochTime,
    dateDeFin: epochTimePlusOneDay,
    libelle: 'Enveloppe test',
    montant: 0,
    ...override,
  }
}

function beneficiaireSubventionRecordFactory(
  override?: Partial<Prisma.BeneficiaireSubventionRecordUncheckedCreateInput>
): Prisma.BeneficiaireSubventionRecordUncheckedCreateInput {
  return {
    demandeDeSubventionId: 1,
    membreId: 'defaultMembreId',
    ...override,
  }
}

function membreRecordFactory(
  override?: Partial<Prisma.MembreRecordUncheckedCreateInput>
): Prisma.MembreRecordUncheckedCreateInput {
  return {
    gouvernanceDepartementCode: '69',
    id: 'prefecture-69',
    isCoporteur: false,
    oldUUID: '30CA3FA5-76B8-471D-A811-D96074B18EB1',
    statut: 'confirme',
    structureId: 10,
    ...override,
  }
}

function contactRecordFactory(
  override?: Partial<Prisma.main_contactUncheckedCreateInput>
): Prisma.main_contactUncheckedCreateInput {
  return {
    email: 'email@example.com',
    est_referent_fne: true,
    fonction: 'Directeur',
    nom: 'Tartempion',
    prenom: 'Michel',
    ...override,
  }
}

function coFinancementRecordFactory(
  override?: Partial<Prisma.CoFinancementRecordUncheckedCreateInput>
): Prisma.CoFinancementRecordUncheckedCreateInput {
  return {
    actionId: 1,
    memberId: 'membre1',
    montant: 0,
    ...override,
  }
}

function porteurActionRecordFactory(
  override?: Partial<Prisma.PorteurActionRecordUncheckedCreateInput>
): Prisma.PorteurActionRecordUncheckedCreateInput {
  return {
    actionId: 1,
    membreId: 'membre1',
    ...override,
  }
}

// Refonte 2026 : personne_affectations legacy (@@ignore'd cote Prisma) a ete
// splittee en deux tables. On expose ici un type de surface compatible avec
// l'usage historique des tests.
type PersonneAffectationOverride = Readonly<{
  est_active?: boolean
  personne_id: number
  source?: string
  structure_id: number
  type: 'lieu_activite' | 'structure_emploi'
}>

function personneFactory(override?: Partial<Prisma.personneUncheckedCreateInput>): Prisma.personneUncheckedCreateInput {
  return {
    nom: 'Dupont',
    prenom: 'Alice',
    ...override,
  }
}
