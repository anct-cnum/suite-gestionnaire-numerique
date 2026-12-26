import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaLieuxCoopLoader } from './PrismaLieuxCoopLoader'
import {
  creerUneActiviteCoop,
  creerUnePersonne,
  creerUnePersonneAffectation,
  creerUneStructure,
  creerUnGroupement,
  materialiserLesActivitesCoop,
} from './testHelper'
import prisma from '../../prisma/prismaClient'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

describe('lieux coop loader : périmètre', () => {
  // Sérialise les fichiers de tests qui matérialisent le schéma coop (verrou tenu par la connexion
  // unique du worker, connection_limit=1).
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await materialiserLesActivitesCoop()
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it.each<Readonly<{ attendus: ReadonlyArray<string>; intention: string; scopeFiltre: ScopeFiltre }>>([
    {
      attendus: ['244611', '244612'],
      intention:
        'une structure co-porteuse : les lieux de sa structure et ceux des départements co-portés, pas ceux d’un département où elle est simple membre',
      scopeFiltre: { codesCoportes: ['05'], id: 244601, type: 'structure_et_departements' },
    },
    {
      attendus: ['244612'],
      intention: 'un gestionnaire départemental : les lieux de son département',
      scopeFiltre: { codes: ['05'], type: 'departemental' },
    },
    {
      attendus: ['244611'],
      intention: 'un gestionnaire de structure : les lieux de sa structure',
      scopeFiltre: { id: 244601, type: 'structure' },
    },
    {
      attendus: ['244612', '244613'],
      intention: 'un grand réseau : les lieux de ses structures',
      scopeFiltre: { id: 244621, type: 'reseau' },
    },
  ])('$intention', async ({ attendus, scopeFiltre }) => {
    // GIVEN
    await creerUneStructure({ departementCode: '75', id: 244601, nom: 'Ma structure' })
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnGroupement({ id: 244621, nom: 'Réseau', type: 'grand_reseau' })
    await prisma.groupementStructureRecord.create({
      data: { groupementId: 244621, origine: 'import', structureAdministrativeId: 244603 },
    })
    await creerUnLieuAvecActivite(244611, 'Lieu de ma structure', '26', 244601)
    await creerUnLieuAvecActivite(244612, 'Lieu du département co-porté', '05', 244603)
    await creerUnLieuAvecActivite(244613, 'Lieu du département membre', '26', 244603)

    // WHEN
    const lieux = await new PrismaLieuxCoopLoader().rechercher('Lieu', scopeFiltre)

    // THEN
    expect(lieux.map((lieu) => lieu.value)).toStrictEqual(attendus)
  })

  it('un administrateur : les lieux de toutes les activités', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnLieuAvecActivite(244612, 'Lieu du département co-porté', '05', 244603)

    // WHEN
    const lieux = await new PrismaLieuxCoopLoader().rechercher('Lieu du département co-porté', { type: 'national' })

    // THEN
    expect(lieux.map((lieu) => lieu.value)).toStrictEqual(['244612'])
  })

  it('un lieu dont toutes les activités sont supprimées côté Coop n’est plus un lieu coop', async () => {
    // GIVEN
    await creerUneStructure({ departementCode: '26', id: 244603, nom: 'Structure membre' })
    await creerUnLieuAvecActivite(244612, 'Lieu actif', '05', 244603)
    await creerUnLieuAvecActivite(244613, 'Lieu sans activité restante', '26', 244603, { supprimee: true })

    // WHEN
    const lieux = await new PrismaLieuxCoopLoader().rechercher('Lieu', { type: 'national' })

    // THEN
    expect(lieux.map((lieu) => lieu.value)).toStrictEqual(['244612'])
  })
})

async function creerUnLieuAvecActivite(
  lieuId: number,
  nom: string,
  departement: string,
  structureEmployeuseId: number,
  activite: Readonly<{ supprimee: boolean }> = { supprimee: false }
): Promise<void> {
  const adresse = await prisma.adresse.create({
    data: { code_insee: `${departement}002`, code_postal: `${departement}000`, nom_commune: 'Commune', nom_voie: nom },
  })
  const lieuCoopId = `00000000-0000-4000-8000-${String(lieuId).padStart(12, '0')}`
  await prisma.main_lieu_inclusion.create({
    data: { adresse_id: adresse.id, id: lieuId, nom, structure_coop_id: lieuCoopId },
  })
  const personneId = await creerUnePersonne({ is_mediateur: true })
  await creerUnePersonneAffectation({
    personne_id: personneId,
    structure_id: structureEmployeuseId,
    type: 'structure_emploi',
  })
  await prisma.main_personne_affectations_lieu.create({
    data: { est_active: true, lieu_id: lieuId, personne_id: personneId, source: 'coop' },
  })
  await creerUneActiviteCoop({ lieuCoopId, structureEmployeuseId, supprimee: activite.supprimee })
}
