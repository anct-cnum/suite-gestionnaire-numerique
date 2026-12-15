import { describe, expect, it } from 'vitest'

import {
  RattachementReseauRepository,
  RattacherUneStructureAUnReseau,
  TypeGroupement,
} from './RattacherUneStructureAUnReseau'

describe('rattacher une structure à un réseau', () => {
  it('quand la structure n’est rattachée à aucun réseau alors elle est rattachée', async () => {
    // GIVEN
    const repository = new RepositorySpy({})

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('OK')
    expect(repository.rattachements).toStrictEqual([{ groupementId: 21, structureId: 7 }])
  })

  it('quand la structure est rattachée à un autre réseau alors elle est refusée', async () => {
    // GIVEN
    const repository = new RepositorySpy({ reseauActif: 22 })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureRattacheeAUnAutreReseau')
    expect(repository.rattachements).toStrictEqual([])
  })

  it('quand la structure est déjà rattachée à ce réseau alors rien ne change', async () => {
    // GIVEN
    const repository = new RepositorySpy({ reseauActif: 21 })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureDejaRattachee')
    expect(repository.rattachements).toStrictEqual([])
  })

  it('quand la structure, refusée, a été détachée entre-temps alors elle reste refusée', async () => {
    // GIVEN
    const repository = new RepositorySpy({ reseauActif: 22, reseauActifApresRefus: undefined })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureRattacheeAUnAutreReseau')
    expect(repository.rattachements).toStrictEqual([])
  })

  it.each<Readonly<{ cas: string; type: TypeGroupement | undefined }>>([
    { cas: 'un hub', type: 'hub' },
    { cas: 'un groupement inconnu', type: undefined },
  ])('quand le groupement est $cas alors rien n’est rattaché', async ({ type }) => {
    // GIVEN
    const repository = new RepositorySpy({ type })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 1, structureId: 7 })

    // THEN
    expect(result).toBe('groupementNonReseau')
    expect(repository.rattachements).toStrictEqual([])
  })

  it('quand la structure n’existe pas alors rien n’est rattaché', async () => {
    // GIVEN
    const repository = new RepositorySpy({ structureExiste: false })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureIntrouvable')
    expect(repository.rattachements).toStrictEqual([])
  })
})

// Le contrôle « rattachée à aucun réseau » et l'écriture sont atomiques côté repository : le spy les simule
// d'un seul tenant, à partir du réseau actif de la structure.
class RepositorySpy implements RattachementReseauRepository {
  readonly rattachements: Array<Readonly<{ groupementId: number; structureId: number }>> = []
  readonly #etat: Etat
  #reseauActif: number | undefined

  constructor(etat: Partial<Etat>) {
    this.#etat = { reseauActif: undefined, structureExiste: true, type: 'grand_reseau', ...etat }
    this.#reseauActif = this.#etat.reseauActif
  }

  async rattacherSiLibre(structureId: number, groupementId: number): Promise<boolean> {
    if (this.#reseauActif !== undefined) {
      if ('reseauActifApresRefus' in this.#etat) {
        this.#reseauActif = this.#etat.reseauActifApresRefus
      }
      return Promise.resolve(false)
    }
    this.rattachements.push({ groupementId, structureId })
    this.#reseauActif = groupementId
    return Promise.resolve(true)
  }

  async reseauActifDe(): Promise<number | undefined> {
    return Promise.resolve(this.#reseauActif)
  }

  async structureExiste(): Promise<boolean> {
    return Promise.resolve(this.#etat.structureExiste)
  }

  async typeDuGroupement(): Promise<TypeGroupement | undefined> {
    return Promise.resolve(this.#etat.type)
  }
}

type Etat = Readonly<{
  reseauActif: number | undefined
  reseauActifApresRefus?: number
  structureExiste: boolean
  type: TypeGroupement | undefined
}>
