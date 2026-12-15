import { describe, expect, it } from 'vitest'

import { DetachementReseauRepository, DetacherUneStructureDUnReseau } from './DetacherUneStructureDUnReseau'
import { TypeGroupement } from './RattacherUneStructureAUnReseau'
import { epochTime } from '@/shared/testHelper'

describe('détacher une structure d’un réseau', () => {
  it('quand la structure est rattachée au réseau alors elle est détachée à la date du jour', async () => {
    // GIVEN
    const repository = new RepositorySpy(1, 'grand_reseau')

    // WHEN
    const result = await new DetacherUneStructureDUnReseau(repository, epochTime).handle({
      groupementId: 21,
      structureId: 7,
    })

    // THEN
    expect(result).toBe('OK')
    expect(repository.detachements).toStrictEqual([{ date: epochTime, groupementId: 21, structureId: 7 }])
  })

  it('quand la structure n’est pas rattachée au réseau, ou en est déjà détachée, alors c’est un échec', async () => {
    // GIVEN
    const repository = new RepositorySpy(0, 'grand_reseau')

    // WHEN
    const result = await new DetacherUneStructureDUnReseau(repository, epochTime).handle({
      groupementId: 21,
      structureId: 7,
    })

    // THEN
    expect(result).toBe('rattachementIntrouvable')
  })

  it.each<Readonly<{ cas: string; type: TypeGroupement | undefined }>>([
    { cas: 'un hub', type: 'hub' },
    { cas: 'un groupement inconnu', type: undefined },
  ])('quand le groupement est $cas alors rien n’est détaché', async ({ type }) => {
    // GIVEN
    const repository = new RepositorySpy(1, type)

    // WHEN
    const result = await new DetacherUneStructureDUnReseau(repository, epochTime).handle({
      groupementId: 1,
      structureId: 7,
    })

    // THEN
    expect(result).toBe('groupementNonReseau')
    expect(repository.detachements).toStrictEqual([])
  })
})

class RepositorySpy implements DetachementReseauRepository {
  readonly detachements: Array<Readonly<{ date: Date; groupementId: number; structureId: number }>> = []
  readonly #nombre: number
  readonly #type: TypeGroupement | undefined

  constructor(nombre: number, type: TypeGroupement | undefined) {
    this.#nombre = nombre
    this.#type = type
  }

  async detacher(structureId: number, groupementId: number, date: Date): Promise<number> {
    this.detachements.push({ date, groupementId, structureId })
    return Promise.resolve(this.#nombre)
  }

  async typeDuGroupement(): Promise<TypeGroupement | undefined> {
    return Promise.resolve(this.#type)
  }
}
