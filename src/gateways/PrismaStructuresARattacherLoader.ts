import { Prisma } from '../../prisma/generated/client'
import prisma from '../../prisma/prismaClient'
import {
  StructuresARattacherLoader,
  StructureTrouveeReadModel,
} from '@/use-cases/queries/RechercherLesStructuresARattacher'

// Recherche des structures à ajouter à un réseau (#2442, RG1 à RG6) : toutes les structures inscrites dans MIN
// (non supprimées), par nom, SIRET/RIDET ou commune. Majuscules, accents, tirets et apostrophes sont ignorés ;
// un SIRET se saisit avec ou sans espaces. Le réseau actif vient de main.groupement_structure (une ligne par
// structure, DS-ADR-005) ; le contact référent est le premier contact de la structure, dans l'ordre de sa fiche.
// Tri par pertinence (RG4) : SIRET/RIDET exact, nom exact, commune exacte, nom ou commune dont un mot commence par
// le terme, puis le reste (terme au milieu d'un mot : « arras » dans « Castelsarrasin »), chaque groupe par nom.
export class PrismaStructuresARattacherLoader implements StructuresARattacherLoader {
  async rechercher(terme: string, limite: number): Promise<ReadonlyArray<StructureTrouveeReadModel>> {
    const motif = `%${echapperLeMotif(terme)}%`
    // Le terme en début de mot : en tête du libellé ou après un espace (tirets et apostrophes en sont, normalisés)
    const motifEnDebutDeMot = `% ${echapperLeMotif(terme)}%`
    const nomNormalise = normaliser(Prisma.sql`COALESCE(sa.denomination_antenne, sa.denomination_sirene)`)
    const communeNormalisee = normaliser(Prisma.sql`a.nom_commune`)
    const termeNormalise = normaliser(Prisma.sql`${terme}`)
    const debutDeMotNormalise = normaliser(Prisma.sql`${motifEnDebutDeMot}`)
    const identifiant = terme.replaceAll(/\s/gu, '')
    const debutDIdentifiant = `${identifiant}%`
    const rechercheParIdentifiant = /^\d+$/u.test(identifiant)
      ? Prisma.sql`OR sa.siret LIKE ${debutDIdentifiant} OR sa.ridet LIKE ${debutDIdentifiant}`
      : Prisma.empty

    const lignes = await prisma.$queryRaw<ReadonlyArray<Ligne>>`
      SELECT
        sa.id,
        COALESCE(sa.denomination_antenne, sa.denomination_sirene, '') AS nom,
        sa.siret,
        sa.ridet,
        cj.nom AS typologie,
        a.code_postal,
        a.nom_commune AS commune,
        a.departement,
        TRIM(CONCAT_WS(' ', a.numero_voie::text, a.repetition, a.nom_voie)) AS voie,
        gs.groupement_id AS reseau_actif,
        referent.nom AS contact_nom,
        referent.prenom AS contact_prenom,
        referent.fonction AS contact_fonction,
        referent.email AS contact_email
      FROM main.structure_administrative sa
      LEFT JOIN main.adresse a ON a.id = sa.adresse_id
      LEFT JOIN reference.categories_juridiques cj ON cj.code = sa.categorie_juridique
      LEFT JOIN main.groupement_structure gs ON gs.structure_administrative_id = sa.id AND gs.detache_le IS NULL
      LEFT JOIN LATERAL (
        SELECT c.nom, c.prenom, c.fonction, c.email
        FROM main.contact_structure_administrative csa
        JOIN main.contact c ON c.id = csa.contact_id
        WHERE csa.structure_administrative_id = sa.id
        ORDER BY c.est_referent_fne DESC, c.nom ASC, c.prenom ASC
        LIMIT 1
      ) referent ON true
      WHERE sa.deleted_at IS NULL
        AND (
          ${nomNormalise} LIKE ${normaliser(Prisma.sql`${motif}`)}
          OR ${normaliser(Prisma.sql`sa.denomination_sirene`)} LIKE ${normaliser(Prisma.sql`${motif}`)}
          OR ${communeNormalisee} LIKE ${normaliser(Prisma.sql`${motif}`)}
          ${rechercheParIdentifiant}
        )
      ORDER BY
        (sa.siret = ${identifiant} OR sa.ridet = ${identifiant}) IS TRUE DESC,
        (${nomNormalise} = ${termeNormalise}) IS TRUE DESC,
        (${communeNormalisee} = ${termeNormalise}) IS TRUE DESC,
        (' ' || ${nomNormalise} LIKE ${debutDeMotNormalise}
          OR ' ' || ${communeNormalisee} LIKE ${debutDeMotNormalise}) IS TRUE DESC,
        nom ASC,
        sa.id ASC
      LIMIT ${limite}
    `

    return lignes.map(versReadModel)
  }
}

type Ligne = Readonly<{
  code_postal: null | string
  commune: null | string
  contact_email: null | string
  contact_fonction: null | string
  contact_nom: null | string
  contact_prenom: null | string
  departement: null | string
  id: number
  nom: string
  reseau_actif: null | number
  ridet: null | string
  siret: null | string
  typologie: null | string
  voie: null | string
}>

// Minuscules, sans accents ; tirets et apostrophes valent des espaces (« Sainte-Catherine » = « sainte catherine »).
function normaliser(expression: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`public.unaccent(lower(translate(${expression}, '-''’', '   ')))`
}

function echapperLeMotif(valeur: string): string {
  return valeur.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

function versReadModel(ligne: Ligne): StructureTrouveeReadModel {
  return {
    adresse:
      ligne.commune === null
        ? null
        : {
            codePostal: ligne.code_postal ?? '',
            commune: ligne.commune,
            departement: ligne.departement ?? '',
            voie: ligne.voie ?? '',
          },
    contactReferent:
      ligne.contact_email === null
        ? null
        : {
            email: ligne.contact_email,
            fonction: ligne.contact_fonction ?? '',
            nom: ligne.contact_nom ?? '',
            prenom: ligne.contact_prenom ?? '',
          },
    id: ligne.id,
    nom: ligne.nom,
    reseauActif: ligne.reseau_actif,
    ridet: ligne.ridet,
    siret: ligne.siret,
    typologie: ligne.typologie,
  }
}
