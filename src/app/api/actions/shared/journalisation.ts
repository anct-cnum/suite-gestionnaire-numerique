import { randomUUID } from 'node:crypto'

import { getSession } from '@/gateways/NextAuthAuthentificationGateway'
import { contexteJournalisationMin } from '@/gateways/shared/contexteJournalisationMin'

// Enveloppe une server action mutante : toutes les écritures effectuées pendant
// son exécution sont journalisées dans source.min__evenements avec un runId commun.
// La session n'est résolue qu'à la première mutation réellement journalisée.
// Un gestionnaire de groupement est en lecture seule (#2372) : seules les actions sur son propre compte
// et sur son équipe passent ouverteAuxGroupements.
export async function avecJournalisationMin<Retour>(
  fn: () => Promise<Retour>,
  { ouverteAuxGroupements = false }: Readonly<{ ouverteAuxGroupements?: boolean }> = {}
): Promise<Retour> {
  return contexteJournalisationMin.run(
    {
      actorId: undefined,
      bufferTransaction: null,
      clientTransaction: null,
      ouverteAuxGroupements,
      async resoudreSub() {
        return (await getSession())?.user.sub
      },
      runId: randomUUID(),
    },
    fn
  )
}
