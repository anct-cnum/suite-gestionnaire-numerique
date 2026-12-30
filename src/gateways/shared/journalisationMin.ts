import { contexteJournalisationMin, EvenementMin } from './contexteJournalisationMin'
import { Prisma } from '../../../prisma/generated/client'
import { ClientExecuteur, insererEvenementsMin, resoudreActeurMin } from '../../../prisma/journalisationMinExtension'

// Ouvre une transaction Prisma en différant l'écriture des événements interceptés
// par l'extension : écrits après commit, jetés si rollback. Le client de transaction
// est exposé dans le contexte pour que les lectures auxiliaires de l'extension passent
// par lui (une seule connexion du pool, visibilité des écritures non commitées).
export async function journaliserTransaction<Retour>(
  client: ClientTransactionnel,
  fn: (tx: Prisma.TransactionClient) => Promise<Retour>
): Promise<Retour> {
  const contexte = contexteJournalisationMin.getStore()
  if (contexte === undefined) {
    return client.$transaction(fn)
  }
  contexte.bufferTransaction = []
  try {
    const resultat = await client.$transaction(async (transaction) => {
      contexte.clientTransaction = transaction
      try {
        return await fn(transaction)
      } finally {
        contexte.clientTransaction = null
      }
    })
    await insererEvenementsMin(client, contexte.runId, contexte.bufferTransaction)

    return resultat
  } finally {
    contexte.bufferTransaction = null
  }
}

// Helpers pour les écritures en SQL brut (non interceptables par l'extension Prisma) :
// chaque ligne touchée est journalisée dans source.min__evenements, DANS la transaction
// (rollback = événements jetés). La clé primaire est `id`, sauf mention d'une autre colonne (`cle`),
// par exemple structure_administrative_id pour main.groupement_structure.

// SELECT to_jsonb d'une ligne par sa clé — sélection « avant » des updates mono-ligne.
export function selectionLigne(sourceKey: string, id: number | string, cle = 'id'): Prisma.Sql {
  return Prisma.sql`SELECT to_jsonb(t.*) AS ligne FROM ${Prisma.raw(sourceKey)} t WHERE t.${Prisma.raw(cle)} = ${id}`
}

// Journalise en « create » la ligne fraîchement insérée (relue par sa clé).
export async function journaliserCreateBrut(
  tx: Prisma.TransactionClient,
  sourceKey: string,
  id: number | string,
  cle = 'id'
): Promise<void> {
  if (contexteJournalisationMin.getStore() === undefined) {
    return
  }
  const ligne = await relireParId(tx, sourceKey, id, cle)
  if (ligne === null) {
    return
  }
  await enregistrerEvenementMin(tx, { action: 'create', entityId: String(id), sourceKey, value: ligne })
}

// Journalise en « delete » les lignes que `mutation` va supprimer : `selectionAvant`
// (SELECT to_jsonb(x.*) AS ligne … avec le même WHERE que la mutation) capture le snapshot.
export async function journaliserDeleteBrut<Retour>(
  tx: Prisma.TransactionClient,
  sourceKey: string,
  selectionAvant: Prisma.Sql,
  mutation: () => Promise<Retour>
): Promise<Retour> {
  if (contexteJournalisationMin.getStore() === undefined) {
    return mutation()
  }
  const avant = await lignesJson(tx, selectionAvant)
  const resultat = await mutation()
  for (const ligne of avant) {
    await enregistrerEvenementMin(tx, {
      action: 'delete',
      entityId: String(ligne.id as number | string),
      sourceKey,
      value: ligne,
    })
  }

  return resultat
}

// Journalise en « update » les lignes que `mutation` va modifier : `selectionAvant` capture
// l'état avant (même WHERE que la mutation), chaque ligne est relue par sa clé après coup pour
// n'émettre que les colonnes réellement changées ({ old, new }). La mutation ne doit pas modifier la clé.
export async function journaliserUpdateBrut<Retour>(
  tx: Prisma.TransactionClient,
  sourceKey: string,
  selectionAvant: Prisma.Sql,
  mutation: () => Promise<Retour>,
  cle = 'id'
): Promise<Retour> {
  if (contexteJournalisationMin.getStore() === undefined) {
    return mutation()
  }
  const avant = await lignesJson(tx, selectionAvant)
  const resultat = await mutation()
  for (const ligne of avant) {
    const id = ligne[cle] as number | string
    const apres = await relireParId(tx, sourceKey, id, cle)
    if (apres === null) {
      continue
    }
    const difference = differencierJson(ligne, apres)
    if (difference === null) {
      continue
    }
    await enregistrerEvenementMin(tx, {
      action: 'update',
      entityId: String(id),
      sourceKey,
      value: difference,
    })
  }

  return resultat
}

type ClientTransactionnel = ClientExecuteur &
  Readonly<{
    $transaction<Retour>(fn: (tx: Prisma.TransactionClient) => Promise<Retour>): Promise<Retour>
  }>

type LigneJson = Record<string, unknown>

// Journalise un événement construit manuellement dans la transaction courante.
async function enregistrerEvenementMin(tx: ClientExecuteur, evenement: EvenementMin): Promise<void> {
  const contexte = contexteJournalisationMin.getStore()
  if (contexte === undefined) {
    return
  }
  const userId = await resoudreActeurMin(tx, contexte)
  if (userId === null) {
    return
  }
  await insererEvenementsMin(tx, contexte.runId, [{ ...evenement, userId }])
}

async function lignesJson(tx: Prisma.TransactionClient, selection: Prisma.Sql): Promise<ReadonlyArray<LigneJson>> {
  const lignes = await tx.$queryRaw<Array<Readonly<{ ligne: LigneJson }>>>(selection)

  return lignes.map(({ ligne }) => ligne)
}

async function relireParId(
  tx: Prisma.TransactionClient,
  sourceKey: string,
  id: number | string,
  cle: string
): Promise<LigneJson | null> {
  const lignes = await tx.$queryRaw<Array<Readonly<{ ligne: LigneJson }>>>(selectionLigne(sourceKey, id, cle))

  return lignes.at(0)?.ligne ?? null
}

function differencierJson(avant: LigneJson, apres: LigneJson): null | Readonly<{ new: LigneJson; old: LigneJson }> {
  const anciennes: LigneJson = {}
  const nouvelles: LigneJson = {}
  for (const colonne of Object.keys(apres)) {
    if (JSON.stringify(avant[colonne]) === JSON.stringify(apres[colonne])) {
      continue
    }
    anciennes[colonne] = avant[colonne]
    nouvelles[colonne] = apres[colonne]
  }
  if (Object.keys(nouvelles).length === 0) {
    return null
  }

  return { new: nouvelles, old: anciennes }
}
