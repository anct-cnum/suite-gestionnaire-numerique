import {
  journaliserCreateBrut,
  journaliserDeleteBrut,
  journaliserUpdateBrut,
  selectionLigne,
} from './journalisationMin'
import { Prisma } from '../../../prisma/generated/client'
import { NotionCle } from '@/use-cases/commands/TransfererNotionsStructure'

const TAILLE_DU_LOT_COOP = 1000
// La clé de main.groupement_structure (pas de colonne id).
const CLE_RATTACHEMENT = 'structure_administrative_id'

// Les 5 notions transférables — une fusion = déplacer la totalité.
export const TOUTES_NOTIONS: ReadonlyArray<NotionCle> = ['aidantsConnect', 'contacts', 'coop', 'idposte', 'membre']

// Cœur transactionnel partagé entre le transfert (sous-ensemble de notions) et la fusion (les 6).
// Charge les structures, applique les gardes C1/C2 puis les mutations des notions choisies, et
// renvoie les compteurs de références coop repointées (à tracer dans le journal). Ne gère
// NI la transaction (fournie par l'appelant), NI le soft-delete, NI l'audit, NI le balayage résiduel
// — laissés à chaque repository selon sa sémantique.
export async function deplacerNotionsDansTransaction(
  tx: Prisma.TransactionClient,
  deplacement: Deplacement
): Promise<DeplacementFailure | NotionsDeplacees> {
  const { idCible, idSource, notions } = deplacement
  function choisi(notion: NotionCle): boolean {
    return notions.includes(notion)
  }

  const lignes = await tx.$queryRaw<Array<LigneStructure>>`
    SELECT id, deleted_at, structure_coop_id, structure_tp_id, structure_ac_id, nb_mandats_ac
    FROM main.structure_administrative WHERE id IN (${idSource}, ${idCible})
  `
  const source = lignes.find((ligne) => ligne.id === idSource)
  const cible = lignes.find((ligne) => ligne.id === idCible)
  if (source === undefined || cible === undefined || source.deleted_at !== null || cible.deleted_at !== null) {
    return 'structureIntrouvable'
  }

  if (collisionIdentifiantSource(choisi, source, cible)) {
    return 'collisionIdentifiantSource'
  }
  if (choisi('membre') && (await collisionMembreGouvernance(tx, idSource, idCible))) {
    return 'collisionMembreGouvernance'
  }

  if (choisi('membre')) {
    await transfererMembre(tx, idSource, idCible)
  }
  if (choisi('contacts')) {
    await transfererContacts(tx, idSource, idCible)
  }
  const referencesCoop = choisi('coop') ? await transfererCoop(tx, idSource, idCible, source, cible) : {}
  if (choisi('idposte')) {
    await transfererIdposte(tx, idSource, idCible, source)
  }
  if (choisi('aidantsConnect')) {
    await transfererAidantsConnect(tx, idSource, idCible, source)
  }

  return { referencesCoop }
}

// La source ne porte plus rien = 0 ligne sur les 6 FK ET 0 id scalaire sortant (coop/tp/ac). Les
// champs d'identité (siret/ridet/rna) ne comptent pas : ce ne sont pas des vecteurs de resync.
export async function sourceEstVide(tx: Prisma.TransactionClient, idSource: number): Promise<boolean> {
  const lignes = await tx.$queryRaw<Array<{ vide: boolean }>>`
    SELECT NOT (
      EXISTS (SELECT 1 FROM min.utilisateur WHERE structure_id = ${idSource})
      OR EXISTS (SELECT 1 FROM min.membre WHERE structure_id = ${idSource})
      OR EXISTS (SELECT 1 FROM main.poste WHERE structure_id = ${idSource})
      OR EXISTS (SELECT 1 FROM main.contrat WHERE structure_id = ${idSource})
      OR EXISTS (SELECT 1 FROM main.personne_affectations_emploi WHERE structure_administrative_id = ${idSource})
      OR EXISTS (SELECT 1 FROM main.contact_structure_administrative WHERE structure_administrative_id = ${idSource})
      OR EXISTS (
        SELECT 1 FROM main.structure_administrative
        WHERE id = ${idSource}
          AND (structure_coop_id IS NOT NULL OR structure_tp_id IS NOT NULL OR structure_ac_id IS NOT NULL)
      )
    ) AS vide
  `

  return lignes.at(0)?.vide === true
}

export async function soumettreSoftDelete(
  tx: Prisma.TransactionClient,
  idSource: number,
  parUtilisateur: number
): Promise<void> {
  await miseAJourStructure(
    tx,
    idSource,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative
    SET deleted_at = now(),
        deleted_by = array_append(COALESCE(deleted_by, '{}'), ${String(parUtilisateur)}),
        updated_at = now()
    WHERE id = ${idSource}
  `
  )
}

// Rattachements au réseau (main.groupement_structure, une ligne au plus par structure) de la source et de
// la cible, verrouillés jusqu'à la fin de la transaction : un rattachement ou un détachement concurrent
// attend le report (#2502).
export async function lireLesRattachementsAuReseau(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number
): Promise<RattachementsAuReseau> {
  const lignes = await tx.$queryRaw<Array<LigneRattachement>>`
    SELECT structure_administrative_id AS "structureId", groupement_id AS "groupementId", detache_le IS NULL AS actif
    FROM main.groupement_structure
    WHERE structure_administrative_id IN (${idSource}, ${idCible})
    FOR UPDATE
  `

  return {
    cible: lignes.find(({ structureId }) => structureId === idCible),
    source: lignes.find(({ structureId }) => structureId === idSource),
  }
}

// #2502 RG2 : deux rattachements actifs à des réseaux différents ne se fusionnent pas. Il faut d'abord détacher
// l'une des deux structures, comme pour l'ajout d'une structure déjà rattachée à un autre réseau (#2399, #2442).
export function rattacheesADeuxReseaux({ cible, source }: RattachementsAuReseau): boolean {
  return source?.actif === true && cible?.actif === true && source.groupementId !== cible.groupementId
}

// À appeler quand la source va être supprimée (fusion, ou transfert qui la vide) et que les rattachements ne
// sont pas en conflit (cf. rattacheesADeuxReseaux) : la cible reprend le rattachement au réseau de la source
// (RG1 à RG4) et la place de structure de rattachement des groupements qui la désignaient (RG5). La source est
// détachée de son réseau : aucun rattachement actif ne reste sur une structure supprimée. Chaque écriture est
// journalisée (RG6).
export async function reporterLesRattachements(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  rattachements: RattachementsAuReseau
): Promise<void> {
  await reporterLeRattachementAuReseau(tx, idSource, idCible, rattachements)
  await journaliserUpdateBrut(
    tx,
    'main.groupement_structure',
    selectionLigne('main.groupement_structure', idSource, CLE_RATTACHEMENT),
    async () => tx.$executeRaw`
      UPDATE main.groupement_structure SET detache_le = now()
      WHERE structure_administrative_id = ${idSource} AND detache_le IS NULL
    `,
    CLE_RATTACHEMENT
  )
  await journaliserUpdateBrut(
    tx,
    'main.groupement',
    Prisma.sql`SELECT to_jsonb(g.*) AS ligne FROM main.groupement g WHERE g.structure_porteuse_id = ${idSource}`,
    // MIN n'a le droit de modifier que structure_porteuse_id sur main.groupement (migration de l'entrepôt).
    async () => tx.$executeRaw`
      UPDATE main.groupement SET structure_porteuse_id = ${idCible} WHERE structure_porteuse_id = ${idSource}
    `
  )
}

// Le rattachement actif l'emporte (RG1) ; deux rattachements actifs au même réseau : la cible garde le sien
// (RG2) ; sans rattachement actif, la cible garde sa ligne si elle en a une, sinon reprend celle de la source,
// pour l'historique (RG3).
async function reporterLeRattachementAuReseau(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  { cible, source }: RattachementsAuReseau
): Promise<void> {
  if (source === undefined) {
    return
  }
  if (cible === undefined) {
    await tx.$executeRaw`
      INSERT INTO main.groupement_structure (structure_administrative_id, groupement_id, origine, detache_le)
      SELECT ${idCible}, groupement_id, origine, detache_le
      FROM main.groupement_structure WHERE structure_administrative_id = ${idSource}
    `
    await journaliserCreateBrut(tx, 'main.groupement_structure', idCible, CLE_RATTACHEMENT)
    return
  }
  if (!source.actif || cible.actif) {
    return
  }
  await journaliserUpdateBrut(
    tx,
    'main.groupement_structure',
    selectionLigne('main.groupement_structure', idCible, CLE_RATTACHEMENT),
    async () => tx.$executeRaw`
      UPDATE main.groupement_structure cible
      SET groupement_id = source.groupement_id, origine = source.origine, detache_le = NULL
      FROM main.groupement_structure source
      WHERE cible.structure_administrative_id = ${idCible} AND source.structure_administrative_id = ${idSource}
    `,
    CLE_RATTACHEMENT
  )
}

// Update mono-ligne sur main.structure_administrative, journalisé (diff old/new).
async function miseAJourStructure(
  tx: Prisma.TransactionClient,
  id: number,
  mutation: () => Promise<unknown>
): Promise<void> {
  await journaliserUpdateBrut(
    tx,
    'main.structure_administrative',
    selectionLigne('main.structure_administrative', id),
    mutation
  )
}

type DeplacementFailure = 'collisionIdentifiantSource' | 'collisionMembreGouvernance' | 'structureIntrouvable'

type RattachementsAuReseau = Readonly<{
  cible: LigneRattachement | undefined
  source: LigneRattachement | undefined
}>

type LigneRattachement = Readonly<{
  actif: boolean
  groupementId: number
  structureId: number
}>

type NotionsDeplacees = Readonly<{
  referencesCoop: ReferencesCoopRepointees
}>

type ReferencesCoopRepointees = Readonly<Record<string, number>>

type Deplacement = Readonly<{
  idCible: number
  idSource: number
  notions: ReadonlyArray<NotionCle>
}>

interface LigneStructure {
  deleted_at: Date | null
  id: number
  nb_mandats_ac: null | number
  structure_ac_id: null | string
  structure_coop_id: null | string
  structure_tp_id: null | number
}

// Une notion source sélectionnée porte un id scalaire alors que la cible en porte déjà un autre.
// L'uuid coop ne bloque plus : depuis la bascule coop → ids int natifs (ADR-002), il n'est plus un
// vecteur de resync — en cas de doublon il est abandonné, cf. transfererCoop. idposte et Aidants
// Connect restent bloquants (leurs ETL resynchronisent toujours par ces ids).
function collisionIdentifiantSource(
  choisi: (notion: NotionCle) => boolean,
  source: LigneStructure,
  cible: LigneStructure
): boolean {
  function conflit(valeurSource: null | number | string, valeurCible: null | number | string): boolean {
    return valeurSource !== null && valeurCible !== null && valeurSource !== valeurCible
  }

  return (
    (choisi('idposte') && conflit(source.structure_tp_id, cible.structure_tp_id)) ||
    (choisi('aidantsConnect') && conflit(source.structure_ac_id, cible.structure_ac_id))
  )
}

async function collisionMembreGouvernance(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number
): Promise<boolean> {
  const lignes = await tx.$queryRaw<Array<{ collision: boolean }>>`
    SELECT EXISTS (
      SELECT 1 FROM min.membre source
      JOIN min.membre cible ON cible.gouvernance_departement_code = source.gouvernance_departement_code
      WHERE source.structure_id = ${idSource} AND cible.structure_id = ${idCible}
    ) AS collision
  `

  return lignes.at(0)?.collision === true
}

async function deplacerAffectations(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  source: string
): Promise<void> {
  // personne_affectations_emploi : UNIQUE(personne_id, structure_administrative_id, source).
  await journaliserUpdateBrut(
    tx,
    'main.personne_affectations_emploi',
    Prisma.sql`
      SELECT to_jsonb(e.*) AS ligne FROM main.personne_affectations_emploi e
      WHERE e.structure_administrative_id = ${idSource} AND e.source = ${source}
        AND NOT EXISTS (
          SELECT 1 FROM main.personne_affectations_emploi f
          WHERE f.structure_administrative_id = ${idCible} AND f.personne_id = e.personne_id AND f.source = e.source
        )
    `,
    async () => tx.$executeRaw`
      UPDATE main.personne_affectations_emploi e SET structure_administrative_id = ${idCible}
      WHERE e.structure_administrative_id = ${idSource} AND e.source = ${source}
        AND NOT EXISTS (
          SELECT 1 FROM main.personne_affectations_emploi f
          WHERE f.structure_administrative_id = ${idCible} AND f.personne_id = e.personne_id AND f.source = e.source
        )
    `
  )
  await journaliserDeleteBrut(
    tx,
    'main.personne_affectations_emploi',
    Prisma.sql`
      SELECT to_jsonb(e.*) AS ligne FROM main.personne_affectations_emploi e
      WHERE e.structure_administrative_id = ${idSource} AND e.source = ${source}
    `,
    async () => tx.$executeRaw`
      DELETE FROM main.personne_affectations_emploi
      WHERE structure_administrative_id = ${idSource} AND source = ${source}
    `
  )
}

async function transfererAidantsConnect(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  source: LigneStructure
): Promise<void> {
  await deplacerAffectations(tx, idSource, idCible, 'aidants-connect')
  if (source.structure_ac_id === null) {
    return
  }
  await miseAJourStructure(
    tx,
    idSource,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative SET structure_ac_id = NULL, nb_mandats_ac = NULL WHERE id = ${idSource}
  `
  )
  await miseAJourStructure(
    tx,
    idCible,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative
    SET structure_ac_id = ${source.structure_ac_id}::uuid, nb_mandats_ac = ${source.nb_mandats_ac}
    WHERE id = ${idCible}
  `
  )
}

async function transfererContacts(tx: Prisma.TransactionClient, idSource: number, idCible: number): Promise<void> {
  // contact_structure_administrative : UNIQUE(structure_administrative_id, contact_id).
  await journaliserUpdateBrut(
    tx,
    'main.contact_structure_administrative',
    Prisma.sql`
      SELECT to_jsonb(c.*) AS ligne FROM main.contact_structure_administrative c
      WHERE c.structure_administrative_id = ${idSource}
        AND NOT EXISTS (
          SELECT 1 FROM main.contact_structure_administrative d
          WHERE d.structure_administrative_id = ${idCible} AND d.contact_id = c.contact_id
        )
    `,
    async () => tx.$executeRaw`
      UPDATE main.contact_structure_administrative c SET structure_administrative_id = ${idCible}
      WHERE c.structure_administrative_id = ${idSource}
        AND NOT EXISTS (
          SELECT 1 FROM main.contact_structure_administrative d
          WHERE d.structure_administrative_id = ${idCible} AND d.contact_id = c.contact_id
        )
    `
  )
  await journaliserDeleteBrut(
    tx,
    'main.contact_structure_administrative',
    Prisma.sql`
      SELECT to_jsonb(c.*) AS ligne FROM main.contact_structure_administrative c
      WHERE c.structure_administrative_id = ${idSource}
    `,
    async () => tx.$executeRaw`
      DELETE FROM main.contact_structure_administrative WHERE structure_administrative_id = ${idSource}
    `
  )
}

// Les activités coop de la source suivent ses médiateurs vers la cible (cf. repointerReferencesCoop).
async function transfererCoop(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  source: LigneStructure,
  cible: LigneStructure
): Promise<ReferencesCoopRepointees> {
  await deplacerAffectations(tx, idSource, idCible, 'coop')
  await transfererUuidCoop(tx, idSource, idCible, source, cible)

  return repointerReferencesCoop(tx, idSource, idCible)
}

// L'uuid coop de la source est transféré si la cible n'en porte pas (le resync pré-bascule suit la
// cible), sinon ABANDONNÉ (mis à NULL, sans échec) : la cible garde le sien, l'uuid perdu est tracé
// par la fusion dans moved_identifiers. ⚠️ À ne déployer qu'avec le décommissionnement de la
// branche SA du coop-dag : tant qu'il tourne, un uuid abandonné ferait recréer la structure au run
// suivant (lookup par structure_coop_id → insert).
async function transfererUuidCoop(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  source: LigneStructure,
  cible: LigneStructure
): Promise<void> {
  if (source.structure_coop_id === null) {
    return
  }
  await miseAJourStructure(
    tx,
    idSource,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative SET structure_coop_id = NULL WHERE id = ${idSource}
  `
  )
  if (cible.structure_coop_id !== null) {
    return
  }
  await miseAJourStructure(
    tx,
    idCible,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative SET structure_coop_id = ${source.structure_coop_id}::uuid WHERE id = ${idCible}
  `
  )
}

// Depuis la bascule ADR-002, les tables coop référencent la SA par son id int (colonnes dual-write
// `structure_employeuse_main_id` / `structure_main_id`, renommage possible à l'échange final —
// repasse prévue sur les scripts coop définitifs). Sans repointage, la coop continuerait de
// pointer la source (soft-deleted le cas échéant). Détection des colonnes à chaud : no-op tant que
// la coop n'a pas déployé, et dans les bases (test) sans schéma coop — l'ordre de déploiement
// min/coop reste libre. Tables possédées par la coop (volumes jusqu'à plusieurs milliers d'activités
// par structure, triggers des compteurs coop par instruction) : hors journal min__evenements,
// tracées en compteurs dans structure_merge_log.
async function repointerReferencesCoop(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number
): Promise<ReferencesCoopRepointees> {
  const colonnes = await tx.$queryRaw<Array<{ nom: string }>>`
    SELECT table_name || '.' || column_name AS nom
    FROM information_schema.columns
    WHERE table_schema = 'coop'
      AND (table_name, column_name) IN (
        ('activites', 'structure_employeuse_main_id'),
        ('employes_structures', 'structure_main_id')
      )
  `
  const presentes = new Set(colonnes.map(({ nom }) => nom))
  const compteurs: Record<string, number> = {}
  if (presentes.has('activites.structure_employeuse_main_id')) {
    compteurs.coop_activites_repointees = await repointerActivitesCoop(tx, idSource, idCible)
  }
  if (presentes.has('employes_structures.structure_main_id')) {
    compteurs.coop_employes_structures_repointes = await tx.$executeRaw`
      UPDATE coop.employes_structures SET structure_main_id = ${idCible}
      WHERE structure_main_id = ${idSource}
    `
  }

  return compteurs
}

// Par lots : les triggers des compteurs coop (par instruction, tables de transition jointes entre
// elles) ont un coût non linéaire sur une instruction unique — plus de 2 min pour les 56 000
// activités d'une structure, contre une quinzaine de secondes par lots de 1 000 (mesuré en local).
async function repointerActivitesCoop(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number
): Promise<number> {
  let total = 0
  let repointees: number
  do {
    repointees = await tx.$executeRaw`
      UPDATE coop.activites SET structure_employeuse_main_id = ${idCible}
      WHERE id IN (
        SELECT id FROM coop.activites WHERE structure_employeuse_main_id = ${idSource} LIMIT ${TAILLE_DU_LOT_COOP}
      )
    `
    total += repointees
  } while (repointees === TAILLE_DU_LOT_COOP)

  return total
}

async function transfererIdposte(
  tx: Prisma.TransactionClient,
  idSource: number,
  idCible: number,
  source: LigneStructure
): Promise<void> {
  // poste : UNIQUE(poste_conum_id, structure_id, personne_id).
  // On repointe uniquement les postes qui n'entrent pas en collision avec un poste déjà
  // présent sur la cible. On ne SUPPRIME PAS les doublons exacts restants : main.poste est
  // alimentée par l'ETL id-poste (dataspace), MIN ne doit pas y faire de DELETE (il
  // détruirait une ligne ETL, recréée/désynchronisée au run suivant ; min_scalingo n'a
  // d'ailleurs qu'UPDATE sur poste). Les doublons non repointables (cas rare : même
  // poste_conum_id + personne des deux côtés) restent sur la source — la fusion la
  // soft-delete quand même ; un transfert la conserve (sourceEstVide = false) et l'ETL
  // réconcilie au prochain run.
  await journaliserUpdateBrut(
    tx,
    'main.poste',
    Prisma.sql`
      SELECT to_jsonb(p.*) AS ligne FROM main.poste p
      WHERE p.structure_id = ${idSource}
        AND NOT EXISTS (
          SELECT 1 FROM main.poste q
          WHERE q.structure_id = ${idCible}
            AND q.poste_conum_id = p.poste_conum_id
            AND q.personne_id IS NOT DISTINCT FROM p.personne_id
        )
    `,
    async () => tx.$executeRaw`
      UPDATE main.poste p SET structure_id = ${idCible}
      WHERE p.structure_id = ${idSource}
        AND NOT EXISTS (
          SELECT 1 FROM main.poste q
          WHERE q.structure_id = ${idCible}
            AND q.poste_conum_id = p.poste_conum_id
            AND q.personne_id IS NOT DISTINCT FROM p.personne_id
        )
    `
  )
  // contrat : pas de contrainte d'unicité sur structure_id → UPDATE direct.
  await journaliserUpdateBrut(
    tx,
    'main.contrat',
    Prisma.sql`SELECT to_jsonb(c.*) AS ligne FROM main.contrat c WHERE c.structure_id = ${idSource}`,
    async () => tx.$executeRaw`UPDATE main.contrat SET structure_id = ${idCible} WHERE structure_id = ${idSource}`
  )
  await deplacerAffectations(tx, idSource, idCible, 'idposte')
  if (source.structure_tp_id === null) {
    return
  }
  await miseAJourStructure(
    tx,
    idSource,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative SET structure_tp_id = NULL WHERE id = ${idSource}
  `
  )
  await miseAJourStructure(
    tx,
    idCible,
    async () => tx.$executeRaw`
    UPDATE main.structure_administrative SET structure_tp_id = ${source.structure_tp_id} WHERE id = ${idCible}
  `
  )
}

async function transfererMembre(tx: Prisma.TransactionClient, idSource: number, idCible: number): Promise<void> {
  // Re-pointage des membres et de tous les utilisateurs : les dépendants (feuilles de route,
  // subventions, porteurs d'action, cofinancements) suivent via le membre.id inchangé.
  await journaliserUpdateBrut(
    tx,
    'min.membre',
    Prisma.sql`SELECT to_jsonb(m.*) AS ligne FROM min.membre m WHERE m.structure_id = ${idSource}`,
    async () => tx.$executeRaw`UPDATE min.membre SET structure_id = ${idCible} WHERE structure_id = ${idSource}`
  )
  await journaliserUpdateBrut(
    tx,
    'min.utilisateur',
    Prisma.sql`SELECT to_jsonb(u.*) AS ligne FROM min.utilisateur u WHERE u.structure_id = ${idSource}`,
    async () => tx.$executeRaw`UPDATE min.utilisateur SET structure_id = ${idCible} WHERE structure_id = ${idSource}`
  )
}
