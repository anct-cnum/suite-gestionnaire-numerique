import { Prisma } from '../../../prisma/generated/client'

// Structures d'un grand réseau : source unique, la vue de référence de l'entrepôt (DS-ADR-005).
// À utiliser comme sous-requête : `x.structure_id IN (${structuresDuReseau(id)})`.
export function structuresDuReseau(groupementId: number): Prisma.Sql {
  return Prisma.sql`
    SELECT gps.structure_administrative_id
    FROM main.groupement_perimetre_structure gps
    WHERE gps.groupement_id = ${groupementId}
  `
}
