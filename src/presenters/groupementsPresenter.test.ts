import { describe, expect, it } from 'vitest'

import { groupementPresenter, groupementsPresenter, territoiresDUnHubPresenter } from './groupementsPresenter'

describe('groupements presenter', () => {
  it('présente chaque groupement : structure de rattachement, périmètre, structures et gestionnaires', () => {
    // WHEN
    const viewModel = groupementsPresenter(
      {
        groupements: [
          {
            id: 4,
            nom: 'Hub du Sud',
            nombreDeGestionnaires: 2,
            nombreDeStructures: 1225,
            structureDeRattachement: { nom: 'Hub du Sud', siret: '88213145600012' },
            territoire: {
              departements: [
                { code: '13', nom: 'Bouches-du-Rhône' },
                { code: '2A', nom: 'Corse-du-Sud' },
              ],
              regions: ['Bretagne', 'Normandie'],
            },
            type: 'hub',
          },
          {
            id: 21,
            nom: 'La Poste',
            nombreDeGestionnaires: 0,
            nombreDeStructures: 480,
            structureDeRattachement: { nom: 'La Poste', siret: '35600000000048' },
            territoire: { departements: [], regions: [] },
            type: 'grand_reseau',
          },
          {
            id: 24,
            nom: 'Familles rurales',
            nombreDeGestionnaires: 1,
            nombreDeStructures: 0,
            structureDeRattachement: null,
            territoire: { departements: [], regions: [] },
            type: 'grand_reseau',
          },
          {
            id: 27,
            nom: 'APF Handicap',
            nombreDeGestionnaires: 1,
            nombreDeStructures: 12,
            structureDeRattachement: { nom: null, siret: null },
            territoire: { departements: [], regions: [] },
            type: 'grand_reseau',
          },
        ],
        nombreDeGrandsReseaux: 17,
        nombreDeHubs: 14,
        // La recherche a trouvé ces 4 groupements ; les cartes comptent tous les groupements.
        total: 4,
      },
      10
    )

    // THEN
    expect(viewModel).toStrictEqual({
      afficherLaPagination: false,
      groupements: [
        {
          id: 4,
          // Un hub n'a pas de fiche (#2473, RG3).
          lien: null,
          nom: 'Hub du Sud',
          nombreDeGestionnaires: '2',
          nombreDeStructures: '1\u202f225',
          perimetre: 'Bretagne, Normandie, 13 · Bouches-du-Rhône, 2A · Corse-du-Sud',
          structureDeRattachement: { identifiant: 'SIRET 88213145600012', nom: 'Hub du Sud' },
          type: 'Hub',
        },
        {
          id: 21,
          lien: '/groupements/21',
          nom: 'La Poste',
          nombreDeGestionnaires: '0',
          nombreDeStructures: '480',
          perimetre: '',
          structureDeRattachement: { identifiant: 'SIRET 35600000000048', nom: 'La Poste · Siège' },
          type: 'Grand réseau',
        },
        {
          id: 24,
          lien: '/groupements/24',
          nom: 'Familles rurales',
          nombreDeGestionnaires: '1',
          nombreDeStructures: '0',
          perimetre: '',
          structureDeRattachement: { identifiant: 'À compléter', nom: 'Non renseignée' },
          type: 'Grand réseau',
        },
        {
          id: 27,
          lien: '/groupements/27',
          nom: 'APF Handicap',
          nombreDeGestionnaires: '1',
          nombreDeStructures: '12',
          perimetre: '',
          structureDeRattachement: { identifiant: 'SIRET non renseigné', nom: 'Nom non renseigné · Siège' },
          type: 'Grand réseau',
        },
      ],
      synthese: { grandsReseaux: '17', hubs: '14', surLeTotal: 'Sur 31 groupements' },
      total: 4,
    })
  })

  it('la cellule « Périmètre » d’un grand réseau reste vide, même s’il a un territoire (#2473, RG1)', () => {
    // WHEN
    const viewModel = groupementsPresenter(
      {
        groupements: [
          {
            id: 21,
            nom: 'La Poste',
            nombreDeGestionnaires: 0,
            nombreDeStructures: 480,
            structureDeRattachement: null,
            territoire: { departements: [{ code: '75', nom: 'Paris' }], regions: ['Bretagne'] },
            type: 'grand_reseau',
          },
        ],
        nombreDeGrandsReseaux: 1,
        nombreDeHubs: 0,
        total: 1,
      },
      10
    )

    // THEN
    expect(viewModel.groupements[0].perimetre).toBe('')
  })

  it.each([
    { afficherLaPagination: false, intention: 'tient sur une page', surLeTotal: 'Sur 10 groupements', total: 10 },
    { afficherLaPagination: true, intention: 'dépasse une page', surLeTotal: 'Sur 11 groupements', total: 11 },
    { afficherLaPagination: false, intention: 'n’a qu’un groupement', surLeTotal: 'Sur 1 groupement', total: 1 },
  ])('la pagination ne s’affiche que si la liste $intention', ({ afficherLaPagination, surLeTotal, total }) => {
    // WHEN
    const viewModel = groupementsPresenter(
      { groupements: [], nombreDeGrandsReseaux: total, nombreDeHubs: 0, total },
      10
    )

    // THEN
    expect(viewModel.afficherLaPagination).toBe(afficherLaPagination)
    expect(viewModel.synthese.surLeTotal).toBe(surLeTotal)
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
      type: 'grand_reseau',
    })

    // THEN
    expect(viewModel).toStrictEqual({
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
      type: 'Grand réseau',
    })
  })

  it('propose pour le territoire d’un hub chaque région une fois et chaque département avec son code (#2464, RG10)', () => {
    // WHEN
    const viewModel = territoiresDUnHubPresenter([
      { codeDepartement: '2A', codeRegion: '94', nomDepartement: 'Corse-du-Sud', nomRegion: 'Corse' },
      { codeDepartement: '2B', codeRegion: '94', nomDepartement: 'Haute-Corse', nomRegion: 'Corse' },
      { codeDepartement: '75', codeRegion: '11', nomDepartement: 'Paris', nomRegion: 'Île-de-France' },
      {
        codeDepartement: '13',
        codeRegion: '93',
        nomDepartement: 'Bouches-du-Rhône',
        nomRegion: 'Provence-Alpes-Côte d’Azur',
      },
    ])

    // THEN
    expect(viewModel).toStrictEqual({
      departements: [
        { label: '13 · Bouches-du-Rhône', value: '13' },
        { label: '2A · Corse-du-Sud', value: '2A' },
        { label: '2B · Haute-Corse', value: '2B' },
        { label: '75 · Paris', value: '75' },
      ],
      regions: [
        { label: 'Corse', value: '94' },
        { label: 'Île-de-France', value: '11' },
        { label: 'Provence-Alpes-Côte d’Azur', value: '93' },
      ],
    })
  })
})
