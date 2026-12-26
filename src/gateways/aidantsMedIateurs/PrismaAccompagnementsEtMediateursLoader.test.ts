import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaAccompagnementsEtMediateursLoader } from './PrismaAccompagnementsEtMediateursLoader'
import prisma from '../../../prisma/prismaClient'
import { creerUneActiviteCoop, creerUnLieuCoop, materialiserLesActivitesCoop } from '../testHelper'

describe('accompagnements et médiateurs loader : thématiques', () => {
  // Sérialise les fichiers de tests qui matérialisent le schéma coop (verrou tenu par la connexion
  // unique du worker, connection_limit=1).
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await materialiserLesActivitesCoop()
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it('au national, regroupe les accompagnements des activités non supprimées par catégorie de thématique', async () => {
    // GIVEN
    await creerUneActiviteCoop({
      accompagnements: 5,
      structureEmployeuseId: 244601,
      thematiques: ['banque_et_achats_en_ligne'],
    })
    await creerUneActiviteCoop({
      accompagnements: 3,
      structureEmployeuseId: 244601,
      thematiques: ['aide_aux_demarches_administratives', 'navigation_sur_internet'],
    })
    await creerUneActiviteCoop({ accompagnements: 4, structureEmployeuseId: 244601, thematiques: ['email'] })
    await creerUneActiviteCoop({
      accompagnements: 1,
      structureEmployeuseId: 244601,
      thematiques: ['sante', 'logement'],
    })
    await creerUneActiviteCoop({
      accompagnements: 100,
      structureEmployeuseId: 244601,
      supprimee: true,
      thematiques: ['prendre_en_main_du_materiel'],
    })

    // WHEN
    const accompagnements = await new PrismaAccompagnementsEtMediateursLoader().get()

    // THEN
    expect(accompagnements).toMatchObject({
      thematiques: [
        { nom: 'Démarches en ligne', pourcentage: 47 },
        { nom: 'Courriel', pourcentage: 24 },
        { nom: 'Internet', pourcentage: 18 },
        { nom: 'Autres thématiques', nombreThematiquesRestantes: 2, pourcentage: 12 },
      ],
    })
  })

  it('dans un département, ne retient que les activités avec accompagnements des lieux de ce département', async () => {
    // GIVEN
    const lieuParis = await creerUnLieuCoop(244611, '75056')
    const lieuLyon = await creerUnLieuCoop(244612, '69123')
    await creerUneActiviteCoop({
      accompagnements: 2,
      lieuCoopId: lieuParis,
      structureEmployeuseId: 244601,
      thematiques: ['banque_et_achats_en_ligne'],
    })
    await creerUneActiviteCoop({
      accompagnements: 0,
      lieuCoopId: lieuParis,
      structureEmployeuseId: 244601,
      thematiques: ['email'],
    })
    await creerUneActiviteCoop({
      accompagnements: 1,
      lieuCoopId: lieuParis,
      structureEmployeuseId: 244601,
      supprimee: true,
      thematiques: ['navigation_sur_internet'],
    })
    await creerUneActiviteCoop({
      accompagnements: 5,
      lieuCoopId: lieuLyon,
      structureEmployeuseId: 244601,
      thematiques: ['email'],
    })
    await creerUneActiviteCoop({ accompagnements: 1, structureEmployeuseId: 244601, thematiques: ['email'] })

    // WHEN
    const accompagnements = await new PrismaAccompagnementsEtMediateursLoader().get('75')

    // THEN
    expect(accompagnements).toMatchObject({ thematiques: [{ nom: 'Démarches en ligne', pourcentage: 100 }] })
  })
})
