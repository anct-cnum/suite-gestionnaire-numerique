import { describe, expect, it } from 'vitest'

import { CreerUnGroupement, GroupementACreer, GroupementRepository } from './CreerUnGroupement'

describe('créer un groupement', () => {
  it('un grand réseau est créé avec sa structure de rattachement et sans territoire (#2464, T5)', async () => {
    // GIVEN
    const repository = new RepositorySpy()

    // WHEN
    const result = await new CreerUnGroupement(repository).handle({
      nom: '  Croix-Rouge française ',
      structureDeRattachementId: 7,
      territoire: { departements: [], regions: [] },
      type: 'grand_reseau',
    })

    // THEN
    expect(result).toBe('OK')
    expect(repository.structuresVerifiees).toStrictEqual([7])
    expect(repository.crees).toStrictEqual([
      {
        nom: 'Croix-Rouge française',
        structureDeRattachementId: 7,
        territoire: { departements: [], regions: [] },
        type: 'grand_reseau',
      },
    ])
  })

  it('un hub est créé avec son territoire, régions et départements sans doublon (#2464, T6, T7)', async () => {
    // GIVEN
    const repository = new RepositorySpy()

    // WHEN
    const result = await new CreerUnGroupement(repository).handle({
      nom: 'Hub du Sud',
      structureDeRattachementId: null,
      territoire: { departements: ['13', '2A', '13'], regions: ['93', '93'] },
      type: 'hub',
    })

    // THEN
    expect(result).toBe('OK')
    expect(repository.structuresVerifiees).toStrictEqual([])
    expect(repository.crees).toStrictEqual([
      {
        nom: 'Hub du Sud',
        structureDeRattachementId: null,
        territoire: { departements: ['13', '2A'], regions: ['93'] },
        type: 'hub',
      },
    ])
  })

  it('un hub défini par une seule région est créé (#2464, T6)', async () => {
    // GIVEN
    const repository = new RepositorySpy()

    // WHEN
    const result = await new CreerUnGroupement(repository).handle({
      ...grandReseau,
      territoire: { departements: [], regions: ['93'] },
      type: 'hub',
    })

    // THEN
    expect(result).toBe('OK')
    expect(repository.crees).toHaveLength(1)
  })

  it.each([
    {
      echec: 'nomObligatoire',
      groupement: { nom: '   ' },
      intention: 'un nom vide',
    },
    {
      echec: 'territoireObligatoire',
      groupement: { territoire: { departements: [], regions: [] }, type: 'hub' },
      intention: 'un hub sans territoire',
    },
    {
      echec: 'territoireReserveAuxHubs',
      groupement: { territoire: { departements: ['75'], regions: [] }, type: 'grand_reseau' },
      intention: 'un grand réseau avec un territoire',
    },
  ] as const)('$intention est refusé, sans rien créer', async ({ echec, groupement }) => {
    // GIVEN
    const repository = new RepositorySpy()

    // WHEN
    const result = await new CreerUnGroupement(repository).handle({ ...grandReseau, ...groupement })

    // THEN
    expect(result).toBe(echec)
    expect(repository.crees).toStrictEqual([])
  })

  it('une structure de rattachement introuvable est refusée, sans rien créer', async () => {
    // GIVEN
    const repository = new RepositorySpy({ structureExiste: false })

    // WHEN
    const result = await new CreerUnGroupement(repository).handle({ ...grandReseau, structureDeRattachementId: 7 })

    // THEN
    expect(result).toBe('structureIntrouvable')
    expect(repository.crees).toStrictEqual([])
  })

  it('un nom déjà pris est refusé (#2464, T8)', async () => {
    // GIVEN
    const repository = new RepositorySpy({ nomLibre: false })

    // WHEN
    const result = await new CreerUnGroupement(repository).handle(grandReseau)

    // THEN
    expect(result).toBe('nomDejaPris')
  })
})

const grandReseau = {
  nom: 'La Poste',
  structureDeRattachementId: null,
  territoire: { departements: [], regions: [] },
  type: 'grand_reseau',
} as const

class RepositorySpy implements GroupementRepository {
  readonly crees: Array<GroupementACreer> = []
  readonly structuresVerifiees: Array<number> = []
  readonly #nomLibre: boolean
  readonly #structureExiste: boolean

  constructor({
    nomLibre = true,
    structureExiste = true,
  }: Readonly<{ nomLibre?: boolean; structureExiste?: boolean }> = {}) {
    this.#nomLibre = nomLibre
    this.#structureExiste = structureExiste
  }

  async creerSiNomLibre(groupement: GroupementACreer): Promise<boolean> {
    if (this.#nomLibre) {
      this.crees.push(groupement)
    }
    return Promise.resolve(this.#nomLibre)
  }

  async structureExiste(structureId: number): Promise<boolean> {
    this.structuresVerifiees.push(structureId)
    return Promise.resolve(this.#structureExiste)
  }
}
