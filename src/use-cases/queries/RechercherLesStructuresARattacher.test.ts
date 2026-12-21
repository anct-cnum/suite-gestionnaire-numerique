import { describe, expect, it } from 'vitest'

import {
  RechercherLesStructuresARattacher,
  StructuresARattacherLoader,
  StructureTrouveeReadModel,
} from './RechercherLesStructuresARattacher'

describe('rechercher les structures à rattacher à un réseau', () => {
  it('signale pour chaque structure trouvée si elle est libre, déjà dans le réseau ou dans un autre réseau', async () => {
    // GIVEN
    const loader = new LoaderSpy([
      structureTrouvee({ id: 1, reseauActif: null }),
      structureTrouvee({ id: 2, reseauActif: 21 }),
      structureTrouvee({ id: 3, reseauActif: 22 }),
    ])

    // WHEN
    const resultat = await new RechercherLesStructuresARattacher(loader).handle({ groupementId: 21, terme: ' Croix ' })

    // THEN
    expect(loader.recherches).toStrictEqual([{ limite: 11, terme: 'Croix' }])
    expect(resultat).toStrictEqual({
      aDAutresResultats: false,
      structures: [
        { ...structureSansReseau({ id: 1 }), rattachement: 'libre' },
        { ...structureSansReseau({ id: 2 }), rattachement: 'monReseau' },
        { ...structureSansReseau({ id: 3 }), rattachement: 'autreReseau' },
      ],
    })
  })

  it('pour la structure de rattachement d’un groupement à créer, toutes les structures trouvées sont libres (#2464, RG9)', async () => {
    // GIVEN
    const loader = new LoaderSpy([
      structureTrouvee({ id: 1, reseauActif: null }),
      structureTrouvee({ id: 2, reseauActif: 22 }),
    ])

    // WHEN
    const resultat = await new RechercherLesStructuresARattacher(loader).handle({ terme: 'Croix' })

    // THEN
    expect(resultat.structures).toStrictEqual([
      { ...structureSansReseau({ id: 1 }), rattachement: 'libre' },
      { ...structureSansReseau({ id: 2 }), rattachement: 'libre' },
    ])
  })

  it('montre au plus 10 structures et signale qu’il y en a d’autres', async () => {
    // GIVEN
    const loader = new LoaderSpy(
      Array.from({ length: 11 }, (_, index) => structureTrouvee({ id: index + 1, reseauActif: null }))
    )

    // WHEN
    const resultat = await new RechercherLesStructuresARattacher(loader).handle({ groupementId: 21, terme: 'Croix' })

    // THEN
    expect(resultat.aDAutresResultats).toBe(true)
    expect(resultat.structures.map(({ id }) => id)).toStrictEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('ne cherche rien en dessous de 3 caractères', async () => {
    // GIVEN
    const loader = new LoaderSpy([structureTrouvee({ id: 1, reseauActif: null })])

    // WHEN
    const resultat = await new RechercherLesStructuresARattacher(loader).handle({ groupementId: 21, terme: ' Cr  ' })

    // THEN
    expect(loader.recherches).toStrictEqual([])
    expect(resultat).toStrictEqual({ aDAutresResultats: false, structures: [] })
  })
})

class LoaderSpy implements StructuresARattacherLoader {
  readonly recherches: Array<Readonly<{ limite: number; terme: string }>> = []
  readonly #structures: ReadonlyArray<StructureTrouveeReadModel>

  constructor(structures: ReadonlyArray<StructureTrouveeReadModel>) {
    this.#structures = structures
  }

  async rechercher(terme: string, limite: number): Promise<ReadonlyArray<StructureTrouveeReadModel>> {
    this.recherches.push({ limite, terme })
    return Promise.resolve(this.#structures.slice(0, limite))
  }
}

function structureSansReseau(
  override: Partial<StructureTrouveeReadModel>
): Omit<StructureTrouveeReadModel, 'reseauActif'> {
  return {
    adresse: { codePostal: '62223', commune: 'Sainte-Catherine', departement: '62', voie: '172 B RTE DE LENS' },
    contactReferent: { email: 'contact@example.com', fonction: 'Directeur', nom: 'Durand', prenom: 'Didier' },
    id: override.id ?? 1,
    nom: 'Croix-Rouge française · Délégation du Pas-de-Calais',
    ridet: null,
    siret: '79227291600034',
    typologie: 'Association',
  }
}

function structureTrouvee(override: Partial<StructureTrouveeReadModel>): StructureTrouveeReadModel {
  return { ...structureSansReseau(override), reseauActif: override.reseauActif ?? null }
}
