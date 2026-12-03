import { describe, expect, it } from 'vitest'

import {
  RattachementExistant,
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

  it('quand la structure a été détachée d’un réseau alors elle est rattachée de nouveau', async () => {
    // GIVEN
    const repository = new RepositorySpy({ rattachement: { estDetache: true, groupementId: 22 } })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('OK')
    expect(repository.rattachements).toStrictEqual([{ groupementId: 21, structureId: 7 }])
  })

  it('quand la structure est rattachée à un autre réseau alors elle est refusée', async () => {
    // GIVEN
    const repository = new RepositorySpy({ rattachement: { estDetache: false, groupementId: 22 } })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureRattacheeAUnAutreReseau')
    expect(repository.rattachements).toStrictEqual([])
  })

  it('quand la structure est déjà rattachée à ce réseau alors rien ne change', async () => {
    // GIVEN
    const repository = new RepositorySpy({ rattachement: { estDetache: false, groupementId: 21 } })

    // WHEN
    const result = await new RattacherUneStructureAUnReseau(repository).handle({ groupementId: 21, structureId: 7 })

    // THEN
    expect(result).toBe('structureDejaRattachee')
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

class RepositorySpy implements RattachementReseauRepository {
  readonly rattachements: Array<Readonly<{ groupementId: number; structureId: number }>> = []
  readonly #etat: Etat

  constructor(etat: Partial<Etat>) {
    this.#etat = { rattachement: undefined, structureExiste: true, type: 'grand_reseau', ...etat }
  }

  async rattachementDe(): Promise<RattachementExistant | undefined> {
    return Promise.resolve(this.#etat.rattachement)
  }

  async rattacher(structureId: number, groupementId: number): Promise<void> {
    this.rattachements.push({ groupementId, structureId })
    return Promise.resolve()
  }

  async structureExiste(): Promise<boolean> {
    return Promise.resolve(this.#etat.structureExiste)
  }

  async typeDuGroupement(): Promise<TypeGroupement | undefined> {
    return Promise.resolve(this.#etat.type)
  }
}

type Etat = Readonly<{
  rattachement: RattachementExistant | undefined
  structureExiste: boolean
  type: TypeGroupement | undefined
}>
