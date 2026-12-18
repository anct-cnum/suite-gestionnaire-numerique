import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import PrismaAidantDetailsLoader from './AidantDetailsLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure } from './testHelper'
import prisma from '../../prisma/prismaClient'

describe('aidant details loader : employeur', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('donne la structure employeuse de l’aidant et le département de son adresse', async () => {
    // GIVEN
    await prisma.$executeRaw`INSERT INTO admin.region (geom, code, nom)
      VALUES (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), '84', 'Auvergne-Rhône-Alpes')`
    await prisma.$executeRaw`INSERT INTO admin.departement (geom, region_id, code, nom)
      VALUES (
        public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326),
        (SELECT id FROM admin.region WHERE code = '84'),
        '69',
        'Rhône'
      )`
    await creerUneStructure({ departementCode: '69', id: 244611, nom: 'Structure employeuse' })
    const aidantId = await creerUnePersonne({ is_mediateur: true, nom: 'Martin' })
    await creerUnePersonneAffectation({ personne_id: aidantId, structure_id: 244611, type: 'structure_emploi' })

    // WHEN
    const employeur = await new PrismaAidantDetailsLoader().employeur(aidantId)

    // THEN
    expect(employeur).toStrictEqual({ codeDepartementEmployeur: '69', structureEmployeuseId: 244611 })
  })

  it('donne le même employeur que la fiche de l’aidant', async () => {
    // GIVEN
    await prisma.$executeRaw`INSERT INTO admin.region (geom, code, nom)
      VALUES (public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326), '84', 'Auvergne-Rhône-Alpes')`
    await prisma.$executeRaw`INSERT INTO admin.departement (geom, region_id, code, nom)
      VALUES (
        public.ST_GeomFromText('MULTIPOLYGON(((0 0,0 1,1 1,0 0)))', 4326),
        (SELECT id FROM admin.region WHERE code = '84'),
        '69',
        'Rhône'
      )`
    await creerUneStructure({ departementCode: '69', id: 244611, nom: 'Structure employeuse' })
    const aidantId = await creerUnePersonne({ is_mediateur: true, nom: 'Martin' })
    await creerUnePersonneAffectation({ personne_id: aidantId, structure_id: 244611, type: 'structure_emploi' })
    const loader = new PrismaAidantDetailsLoader()

    // WHEN
    const employeur = await loader.employeur(aidantId)
    const fiche = await loader.findById(String(aidantId))

    // THEN
    expect('type' in fiche).toBe(false)
    expect(employeur).toStrictEqual({
      codeDepartementEmployeur: 'codeDepartementEmployeur' in fiche ? fiche.codeDepartementEmployeur : undefined,
      structureEmployeuseId: 'structureEmployeuseId' in fiche ? fiche.structureEmployeuseId : undefined,
    })
  })

  it('ne donne ni structure ni département pour un aidant sans employeur', async () => {
    // GIVEN
    const aidantId = await creerUnePersonne({ is_mediateur: true, nom: 'Martin' })

    // WHEN
    const employeur = await new PrismaAidantDetailsLoader().employeur(aidantId)

    // THEN
    expect(employeur).toStrictEqual({ codeDepartementEmployeur: null, structureEmployeuseId: null })
  })

  it('ne donne ni structure ni département pour un aidant inconnu', async () => {
    // WHEN
    const employeur = await new PrismaAidantDetailsLoader().employeur(999_999_999)

    // THEN
    expect(employeur).toStrictEqual({ codeDepartementEmployeur: null, structureEmployeuseId: null })
  })
})
