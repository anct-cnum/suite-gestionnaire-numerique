import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaDonneesGroupementLoader } from './PrismaDonneesGroupementLoader'
import prisma from '../../../prisma/prismaClient'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure, creerUnGroupement } from '../testHelper'

describe('données groupement loader (#2371)', () => {
  // Même matérialisation minimale du schéma coop que PrismaDonneesStructureLoader.test.ts, sous le même verrou.
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await prisma.$executeRaw`CREATE SCHEMA IF NOT EXISTS coop`
    await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS coop.activites (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      date date,
      suppression timestamp,
      accompagnements_count integer
    )`
    await prisma.$executeRaw`ALTER TABLE coop.activites
      ADD COLUMN IF NOT EXISTS structure_employeuse_main_id integer,
      ADD COLUMN IF NOT EXISTS structure_id uuid,
      ADD COLUMN IF NOT EXISTS lieu_code_insee text`
    await prisma.$executeRaw`CREATE TABLE IF NOT EXISTS coop.lieu_inclusion (
      id uuid PRIMARY KEY,
      code_insee text
    )`
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it('un réseau compte les lieux, les médiateurs et les accompagnements de ses seules structures, jusqu’à aujourd’hui', async () => {
    // GIVEN
    await creerUnGroupement({ id: 21, nom: 'La Poste', type: 'grand_reseau' })
    await creerUneStructure({ departementCode: '69', id: 4901 })
    await creerUneStructure({ departementCode: '69', id: 4902 })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 21, origine: 'import', structureAdministrativeId: 4901 },
    })
    const personneId = await creerUnePersonne({ is_mediateur: true })
    await creerUnePersonneAffectation({ personne_id: personneId, structure_id: 4901, type: 'structure_emploi' })
    await creerUnePersonneAffectation({ personne_id: personneId, structure_id: 4901, type: 'lieu_activite' })
    await prisma.$executeRaw`
      INSERT INTO coop.activites (date, accompagnements_count, structure_employeuse_main_id) VALUES
        ('2026-04-10', 3, 4901), ('2026-06-01', 2, 4901), ('2026-06-20', 5, 4901), ('2026-06-02', 7, 4902)
    `

    // WHEN
    const donnees = await new PrismaDonneesGroupementLoader().get(
      { id: 21, type: 'reseau' },
      new Date('2026-06-15T12:00:00Z')
    )

    // THEN
    expect(donnees).toMatchObject({ nombreLieux: 1, nombreMediateurs: 1, totalAccompagnements: 5 })
    expect(
      'accompagnementsMensuels' in donnees ? donnees.accompagnementsMensuels.map(({ nombre }) => nombre) : []
    ).toStrictEqual([0, 0, 0, 3, 0, 2])
  })

  it('un groupement sans structure ne compte rien', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '69', id: 4901 })

    // WHEN
    const donnees = await new PrismaDonneesGroupementLoader().get(
      { id: 0, type: 'reseau' },
      new Date('2026-06-15T12:00:00Z')
    )

    // THEN
    expect(donnees).toMatchObject({ nombreLieux: 0, nombreMediateurs: 0, totalAccompagnements: 0 })
  })

  it('une structure co-porteuse compte les accompagnements des départements co-portés et de sa structure, pas ceux d’un département où elle est simple membre', async () => {
    // GIVEN
    await prisma.$executeRaw`
      INSERT INTO coop.activites (date, accompagnements_count, structure_employeuse_main_id, lieu_code_insee) VALUES
        ('2026-06-01', 2, 4901, '75056'), ('2026-06-02', 3, 4902, '05061'), ('2026-06-03', 7, 4902, '26362')
    `

    // WHEN
    const donnees = await new PrismaDonneesGroupementLoader().get(
      { codesCoportes: ['05'], id: 4901, type: 'structure_et_departements' },
      new Date('2026-06-15T12:00:00Z')
    )

    // THEN
    expect(donnees).toMatchObject({ totalAccompagnements: 5 })
  })

  it.each([
    { attendu: 3, codes: ['05'], intention: 'compte les accompagnements de ses départements' },
    { attendu: 0, codes: [], intention: 'sans département ne compte aucun accompagnement' },
  ])('un gestionnaire départemental $intention', async ({ attendu, codes }) => {
    // GIVEN
    await prisma.$executeRaw`
      INSERT INTO coop.activites (date, accompagnements_count, structure_employeuse_main_id, lieu_code_insee) VALUES
        ('2026-06-02', 3, 4902, '05061'), ('2026-06-03', 7, 4902, '26362')
    `

    // WHEN
    const donnees = await new PrismaDonneesGroupementLoader().get(
      { codes, type: 'departemental' },
      new Date('2026-06-15T12:00:00Z')
    )

    // THEN
    expect(donnees).toMatchObject({ totalAccompagnements: attendu })
  })
})
