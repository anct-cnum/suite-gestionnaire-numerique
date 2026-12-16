import prisma from '../../prisma/prismaClient'
import { StructureLoader, StructuresReadModel } from '../use-cases/queries/RechercherLesStructures'

export class PrismaStructureLoader implements StructureLoader {
  // Structure retrouvée par son SIRET, comme à l'ajout d'un membre, avec ses contacts existants.
  async contactsExistantsParSiret(siret: string): Promise<ContactsExistantsDeLaStructure | null> {
    const structure = await prisma.main_structure_administrative.findFirst({
      orderBy: { id: 'asc' },
      select: { id: true },
      where: { siret },
    })

    if (!structure) {
      return null
    }

    const contactStructures = await prisma.contact_structure_administrative.findMany({
      include: { contact: true },
      orderBy: { contact_id: 'asc' },
      where: { structure_administrative_id: structure.id },
    })

    return {
      contacts: contactStructures.map(({ contact }) => ({
        email: contact.email,
        fonction: contact.fonction,
        id: contact.id,
        nom: contact.nom,
        prenom: contact.prenom,
      })),
      structureId: structure.id,
    }
  }

  async structures(match: string): Promise<StructuresReadModel> {
    return this.#rechercheFlexible(match)
  }

  async structuresByDepartement(match: string, codeDepartement: string): Promise<StructuresReadModel> {
    return this.#rechercheFlexible(match, 'a.departement = $2', [codeDepartement])
  }

  async structuresByRegion(match: string, codeRegion: string): Promise<StructuresReadModel> {
    const departements = await prisma.departementRecord.findMany({
      select: {
        code: true,
      },
      where: {
        regionCode: codeRegion,
      },
    })

    const codesDepartements = departements.map((departement) => departement.code)

    return this.#rechercheFlexible(match, 'a.departement = ANY($2)', [codesDepartements])
  }

  async #rechercheFlexible(
    match: string,
    whereClause?: string,
    whereParams: ReadonlyArray<ReadonlyArray<string> | string> = []
  ): Promise<StructuresReadModel> {
    const terme = match.trim()

    // Un terme entierement numerique est interprete comme l'identifiant de la
    // structure (celui visible dans l'URL /structure/<id>), cf. #1583.
    if (/^\d+$/.test(terme)) {
      return this.#rechercheParId(terme, whereClause, whereParams)
    }

    const mots = terme.split(/\s+/).filter((mot) => /\p{L}/u.test(mot))

    if (mots.length === 0) {
      return []
    }

    // Refonte 2026 : recherche sur COALESCE(denomination_antenne, denomination_sirene)
    // de main.structure_administrative. denomination_antenne permet de distinguer
    // les antennes d'un grand reseau partageant le SIRET du siege (Emmaüs
    // Connect, Reconnect Groupe SOS, …). L'indicateur FNE est determine par la
    // presence d'un membre confirme (min.membre au statut « confirme ») pour la
    // structure.
    const conditionsMots = mots
      .map(
        (_, index) =>
          `public.word_similarity(public.unaccent(lower($${index + 1})), public.unaccent(lower(COALESCE(sa.denomination_antenne, sa.denomination_sirene)))) > 0.3`
      )
      .join(' AND ')

    const scoreCalcul = mots
      .map(
        (_, index) =>
          `public.word_similarity(public.unaccent(lower($${index + 1})), public.unaccent(lower(COALESCE(sa.denomination_antenne, sa.denomination_sirene))))`
      )
      .join(' + ')
    const scoreMoyen = `(${scoreCalcul}) / ${mots.length}`

    const nbMotsParams = mots.length
    const whereParamsAdjusted =
      whereClause !== undefined && whereClause !== '' ? whereClause.replace(/\$2/g, `$${nbMotsParams + 1}`) : ''

    const whereExtra = whereParamsAdjusted === '' ? '' : `AND ${whereParamsAdjusted}`

    const query = `
      SELECT
        sa.id,
        COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom,
        a.nom_commune as commune,
        EXISTS(SELECT 1 FROM min.membre m WHERE m.structure_id = sa.id) as is_membre,
        EXISTS(
          SELECT 1 FROM min.membre m
          WHERE m.structure_id = sa.id AND m.statut = 'confirme'
        ) as is_fne
      FROM main.structure_administrative sa
      LEFT JOIN main.adresse a ON sa.adresse_id = a.id
      WHERE COALESCE(sa.denomination_antenne, sa.denomination_sirene) IS NOT NULL
        AND sa.deleted_at IS NULL
        AND (${conditionsMots})
      ${whereExtra}
      ORDER BY ${scoreMoyen} DESC, COALESCE(sa.denomination_antenne, sa.denomination_sirene) ASC
      LIMIT 10
    `

    const params = [...mots, ...whereParams]
    const results = await prisma.$queryRawUnsafe<Array<RawResult>>(query, ...params)

    return this.#versReadModels(results)
  }

  async #rechercheParId(
    id: string,
    whereClause?: string,
    whereParams: ReadonlyArray<ReadonlyArray<string> | string> = []
  ): Promise<StructuresReadModel> {
    const whereExtra = whereClause === undefined || whereClause === '' ? '' : `AND ${whereClause}`

    const query = `
      SELECT
        sa.id,
        COALESCE(sa.denomination_antenne, sa.denomination_sirene) AS nom,
        a.nom_commune as commune,
        EXISTS(SELECT 1 FROM min.membre m WHERE m.structure_id = sa.id) as is_membre,
        EXISTS(
          SELECT 1 FROM min.membre m
          WHERE m.structure_id = sa.id AND m.statut = 'confirme'
        ) as is_fne
      FROM main.structure_administrative sa
      LEFT JOIN main.adresse a ON sa.adresse_id = a.id
      WHERE sa.id::text = $1
        AND COALESCE(sa.denomination_antenne, sa.denomination_sirene) IS NOT NULL
        AND sa.deleted_at IS NULL
      ${whereExtra}
    `

    const results = await prisma.$queryRawUnsafe<Array<RawResult>>(query, id, ...whereParams)

    return this.#versReadModels(results)
  }

  #versReadModels(results: ReadonlyArray<RawResult>): StructuresReadModel {
    return results.map((row) => ({
      commune: row.commune ?? '',
      isFne: row.is_fne,
      isMembre: row.is_membre,
      nom: row.nom,
      uid: String(row.id),
    }))
  }
}

type RawResult = Readonly<{
  commune: null | string
  id: number
  is_fne: boolean
  is_membre: boolean
  nom: string
}>

type ContactsExistantsDeLaStructure = Readonly<{
  contacts: ReadonlyArray<
    Readonly<{
      email: string
      fonction: string
      id: number
      nom: string
      prenom: string
    }>
  >
  structureId: number
}>
