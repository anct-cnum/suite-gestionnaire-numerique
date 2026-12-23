import { describe, expect, it } from 'vitest'

import {
  GroupementReadModel,
  GroupementsLoader,
  ListeDesGroupementsLoader,
  ListerLesGroupements,
  RecupererUnGroupement,
} from './RecupererLesGroupements'

describe('récupérer la fiche d’un groupement', () => {
  it('la fiche d’un grand réseau est celle du groupement demandé', async () => {
    // GIVEN
    const grandReseau = groupementReadModel('grand_reseau')
    const loader = loaderStub(grandReseau)

    // WHEN
    const readModel = await new RecupererUnGroupement(loader).handle({ id: 21 })

    // THEN
    expect(loader.groupement).toHaveBeenCalledWith(21)
    expect(readModel).toBe(grandReseau)
  })

  it('un hub n’a pas de fiche (#2473, RG3)', async () => {
    // WHEN
    const readModel = await new RecupererUnGroupement(loaderStub(groupementReadModel('hub'))).handle({ id: 21 })

    // THEN
    expect(readModel).toBeUndefined()
  })

  it('un groupement inconnu n’a pas de fiche', async () => {
    // WHEN
    const readModel = await new RecupererUnGroupement(loaderStub(undefined)).handle({ id: 99 })

    // THEN
    expect(readModel).toBeUndefined()
  })
})

describe('lister les groupements', () => {
  it('retourne tous les groupements du loader', async () => {
    // GIVEN
    const groupements = [
      { id: 1, nom: 'Hinaura' },
      { id: 32, nom: 'APF France handicap - HDF' },
    ]
    const loader: ListeDesGroupementsLoader = {
      listeDesGroupements: async () => Promise.resolve(groupements),
    }

    // WHEN
    const readModel = await new ListerLesGroupements(loader).handle()

    // THEN
    expect(readModel).toStrictEqual(groupements)
  })
})

function groupementReadModel(type: GroupementReadModel['type']): GroupementReadModel {
  return { id: 21, nom: 'La Poste', nombreDeStructures: 0, structures: [], type }
}

function loaderStub(groupement: GroupementReadModel | undefined): GroupementsLoader {
  return {
    groupement: vi.fn<GroupementsLoader['groupement']>().mockResolvedValueOnce(groupement),
    groupements: vi.fn<GroupementsLoader['groupements']>(),
  }
}
