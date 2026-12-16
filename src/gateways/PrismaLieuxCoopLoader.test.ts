import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PrismaLieuxCoopLoader } from './PrismaLieuxCoopLoader'
import { creerUnePersonne, creerUnePersonneAffectation, creerUneStructure } from './testHelper'
import prisma from '../../prisma/prismaClient'

describe('lieux coop loader : périmètre', () => {
  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  it('une structure co-porteuse retrouve les lieux de sa structure et ceux des départements co-portés, pas ceux d’un département où elle est simple membre', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnLieuAvecActivite(244611, 'Lieu de ma structure', '26', 244601)
    await creerUnLieuAvecActivite(244612, 'Lieu du département co-porté', '05', 244603)
    await creerUnLieuAvecActivite(244613, 'Lieu du département membre', '26', 244603)

    // WHEN
    const lieux = await new PrismaLieuxCoopLoader().rechercher('Lieu', {
      codesCoportes: ['05'],
      id: 244601,
      type: 'structure_et_departements',
    })

    // THEN
    expect(lieux.map((lieu) => lieu.value)).toStrictEqual(['244611', '244612'])
  })
})

async function creerUnLieuAvecActivite(
  lieuId: number,
  nom: string,
  departement: string,
  structureEmployeuseId: number
): Promise<void> {
  const adresse = await prisma.adresse.create({
    data: { code_insee: `${departement}002`, code_postal: `${departement}000`, nom_commune: 'Commune', nom_voie: nom },
  })
  await prisma.main_lieu_inclusion.create({ data: { adresse_id: adresse.id, id: lieuId, nom } })
  const personneId = await creerUnePersonne({ is_mediateur: true })
  await creerUnePersonneAffectation({
    personne_id: personneId,
    structure_id: structureEmployeuseId,
    type: 'structure_emploi',
  })
  await prisma.main_personne_affectations_lieu.create({
    data: { est_active: true, lieu_id: lieuId, personne_id: personneId, source: 'coop' },
  })
  await prisma.$executeRaw`
    INSERT INTO main.activites_coop (personne_id, lieu_id, type, date, duree, type_lieu)
    VALUES (${personneId}, ${lieuId}, 'individuel', '2026-01-15', 60, 'LieuActivite')
  `
}
