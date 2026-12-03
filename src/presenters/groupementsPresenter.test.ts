import { describe, expect, it } from 'vitest'

import { groupementPresenter, groupementsPresenter } from './groupementsPresenter'

describe('groupements presenter', () => {
  it('un réseau affiche son nombre de structures rattachées, un hub son territoire', () => {
    // WHEN
    const viewModel = groupementsPresenter([
      { id: 1, nom: 'Hinaura', nombreDeStructures: 0, territoire: ['Auvergne-Rhône-Alpes'], type: 'hub' },
      { id: 17, nom: 'Hub Corse', nombreDeStructures: 0, territoire: [], type: 'hub' },
      { id: 21, nom: 'La Poste', nombreDeStructures: 137, territoire: [], type: 'grand_reseau' },
      { id: 22, nom: 'UNAF', nombreDeStructures: 1, territoire: [], type: 'grand_reseau' },
    ])

    // THEN
    expect(viewModel).toStrictEqual([
      { id: 1, lien: '/groupements/1', nom: 'Hinaura', perimetre: 'Auvergne-Rhône-Alpes', type: 'Hub' },
      { id: 17, lien: '/groupements/17', nom: 'Hub Corse', perimetre: 'Territoire non renseigné', type: 'Hub' },
      {
        id: 21,
        lien: '/groupements/21',
        nom: 'La Poste',
        perimetre: '137 structures rattachées',
        type: 'Grand réseau',
      },
      { id: 22, lien: '/groupements/22', nom: 'UNAF', perimetre: '1 structure rattachée', type: 'Grand réseau' },
    ])
  })

  it('la fiche d’un réseau sépare les structures rattachées des structures détachées', () => {
    // WHEN
    const viewModel = groupementPresenter({
      id: 21,
      nom: 'La Poste',
      nombreDeStructures: 1,
      structures: [
        {
          commune: 'Lyon',
          departement: '69',
          detacheLe: null,
          id: 1,
          nom: 'Bureau de Lyon',
          origine: 'import',
          siret: '35600000000048',
        },
        {
          commune: null,
          departement: null,
          detacheLe: new Date(0),
          id: 2,
          nom: 'Bureau fermé',
          origine: 'manuel',
          siret: null,
        },
      ],
      territoire: [],
      type: 'grand_reseau',
    })

    // THEN
    expect(viewModel).toStrictEqual({
      estReseau: true,
      id: 21,
      nom: 'La Poste',
      structuresDetachees: [
        {
          detacheeLe: '01/01/1970',
          id: 2,
          lien: '/structure/2',
          localisation: '',
          nom: 'Bureau fermé',
          origine: 'Ajout manuel',
          siret: '-',
        },
      ],
      structuresRattachees: [
        {
          detacheeLe: '',
          id: 1,
          lien: '/structure/1',
          localisation: 'Lyon (69)',
          nom: 'Bureau de Lyon',
          origine: 'Import',
          siret: '35600000000048',
        },
      ],
      territoire: 'Territoire non renseigné',
      type: 'Grand réseau',
    })
  })
})
