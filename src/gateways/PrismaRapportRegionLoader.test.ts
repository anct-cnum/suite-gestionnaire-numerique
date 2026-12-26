import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { PrismaRapportRegionLoader } from './PrismaRapportRegionLoader'
import {
  categoriesJuridiques,
  creerUnDepartement,
  creerUneAction,
  creerUneDemandeDeSubvention,
  creerUneEnveloppeFinancement,
  creerUneFeuilleDeRoute,
  creerUneGouvernance,
  creerUneRegion,
  creerUneStructure,
  creerUnMembre,
  creerUnUtilisateur,
  materialiserLesActivitesCoop,
} from './testHelper'
import prisma from '../../prisma/prismaClient'

describe('rapport région loader', () => {
  // Le rapport lit coop.activites (bénéficiaires) : on sérialise avec les autres fichiers de tests
  // qui matérialisent le schéma coop (verrou tenu par la connexion unique du worker).
  beforeAll(async () => {
    await prisma.$queryRaw`SELECT pg_advisory_lock(420001)::text`
    await materialiserLesActivitesCoop()
  })

  beforeEach(async () => prisma.$queryRaw`START TRANSACTION`)

  afterEach(async () => prisma.$queryRaw`ROLLBACK TRANSACTION`)

  afterAll(async () => prisma.$queryRaw`SELECT pg_advisory_unlock(420001)`)

  it('quand le porteur d’une feuille de route a une structure, alors son type est le libellé de la catégorie juridique de cette structure', async () => {
    // GIVEN
    await creerUneFeuilleDeRouteFinancee({ categorieJuridique: categoriesJuridiques.departement })

    // WHEN
    const rapport = await new PrismaRapportRegionLoader().get({ code: '69', type: 'departement' })

    // THEN
    expect(rapport?.franceNumerique.departements).toStrictEqual([
      {
        code: '69',
        feuillesDeRoute: [
          {
            enveloppes: [
              {
                beneficiaires: [],
                besoins: ['etablir_un_diagnostic_territorial', 'structurer_un_fonds'],
                montant: 1000,
                type: 'Formation',
              },
            ],
            nom: 'Feuille de route du Rhône',
            porteur: { nom: 'Département du Rhône', type: 'Département' },
          },
        ],
        // Les noms des membres de la gouvernance sont mis en forme par le loader (#capitaliserNom).
        gouvernance: { coporteurs: ['Département du rhône'], membres: [] },
        nom: 'Rhône',
      },
    ])
  })

  it('quand la structure du porteur n’a pas de catégorie juridique, alors son type est « Non renseigné »', async () => {
    // GIVEN
    await creerUneFeuilleDeRouteFinancee({ categorieJuridique: null })

    // WHEN
    const rapport = await new PrismaRapportRegionLoader().get({ code: '69', type: 'departement' })

    // THEN
    expect(rapport?.franceNumerique.departements[0].feuillesDeRoute[0].porteur).toStrictEqual({
      nom: 'Département du Rhône',
      type: 'Non renseigné',
    })
  })
})

async function creerUneFeuilleDeRouteFinancee({
  categorieJuridique,
}: Readonly<{ categorieJuridique: null | Readonly<{ code: string; nom: string }> }>): Promise<void> {
  if (categorieJuridique !== null) {
    await prisma.categories_juridiques.createMany({
      data: [{ code: categorieJuridique.code, niveau: 3, nom: categorieJuridique.nom }],
      skipDuplicates: true,
    })
  }
  await creerUneRegion({ code: '84', nom: 'Auvergne-Rhône-Alpes' })
  await creerUnDepartement({ code: '69', nom: 'Rhône', regionCode: '84' })
  await creerUneGouvernance({ departementCode: '69' })
  await creerUnUtilisateur({ id: 1 })
  await creerUneStructure({
    categorie_juridique: categorieJuridique?.code ?? null,
    departementCode: '69',
    id: 501,
    nom: 'Département du Rhône',
  })
  await creerUnMembre({
    gouvernanceDepartementCode: '69',
    id: 'departement-69-69',
    isCoporteur: true,
    statut: 'confirme',
    structureId: 501,
  })
  await creerUneFeuilleDeRoute({
    gouvernanceDepartementCode: '69',
    id: 1,
    nom: 'Feuille de route du Rhône',
    porteurId: 'departement-69-69',
  })
  await creerUneAction({ feuilleDeRouteId: 1, id: 1 })
  await creerUneEnveloppeFinancement({ id: 1, libelle: 'Formation' })
  await creerUneDemandeDeSubvention({
    actionId: 1,
    enveloppeFinancementId: 1,
    statut: 'acceptee',
    subventionDemandee: 1000,
  })
}
