import { describe, expect, it } from 'vitest'

import { DetachementReseauRepository, DetacherUneStructureDUnReseau } from './DetacherUneStructureDUnReseau'
import { epochTime } from '@/shared/testHelper'

describe('détacher une structure d’un réseau', () => {
  it('quand la structure est rattachée au réseau alors elle est détachée à la date du jour', async () => {
    // GIVEN
    const repository = new RepositorySpy(1)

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
    const repository = new RepositorySpy(0)

    // WHEN
    const result = await new DetacherUneStructureDUnReseau(repository, epochTime).handle({
      groupementId: 21,
      structureId: 7,
    })

    // THEN
    expect(result).toBe('rattachementIntrouvable')
  })
})

class RepositorySpy implements DetachementReseauRepository {
  readonly detachements: Array<Readonly<{ date: Date; groupementId: number; structureId: number }>> = []
  readonly #nombre: number

  constructor(nombre: number) {
    this.#nombre = nombre
  }

  async detacher(structureId: number, groupementId: number, date: Date): Promise<number> {
    this.detachements.push({ date, groupementId, structureId })
    return Promise.resolve(this.#nombre)
  }
}
