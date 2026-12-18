import { describe, expect, it } from 'vitest'

import {
  DepartementsDuReseauLoader,
  perimetreRechercheDuContexte,
  perimetreRechercheDuGroupement,
} from './PerimetreRechercheTerritoire'
import { PerimetreRechercheTerritoires } from './RechercherTerritoires'
import { Contexte, Scope } from './ResoudreContexte'
import { RoleUtilisateur } from './shared/UnUtilisateurReadModel'

describe('périmètre de recherche territoriale du contexte', () => {
  it.each<
    Readonly<{
      intention: string
      perimetreAttendu: null | PerimetreRechercheTerritoires
      role: RoleUtilisateur
      scopes: ReadonlyArray<Scope>
    }>
  >([
    {
      intention: 'un administrateur dispositif a un périmètre complet',
      perimetreAttendu: { type: 'complet' },
      role: 'administrateur_dispositif',
      scopes: [{ type: 'france' }],
    },
    {
      intention: 'un gestionnaire de département est limité à son département',
      perimetreAttendu: { codesDepartement: ['69'], type: 'departements' },
      role: 'gestionnaire_departement',
      scopes: [{ code: '69', type: 'departement' }],
    },
    {
      intention: 'un gestionnaire de département sans département résolu n’a pas de périmètre',
      perimetreAttendu: null,
      role: 'gestionnaire_departement',
      scopes: [],
    },
    {
      intention: 'un coporteur est limité aux départements qu’il co-porte, sans ceux où il est simple membre',
      perimetreAttendu: { codesDepartement: ['69'], type: 'departements' },
      role: 'gestionnaire_structure',
      scopes: [
        { code: '10', type: 'structure' },
        { code: '69', type: 'coporteur' },
        { code: '71', type: 'membre' },
      ],
    },
    {
      intention: 'un gestionnaire de structure membre non coporteur n’a pas de périmètre',
      perimetreAttendu: null,
      role: 'gestionnaire_structure',
      scopes: [
        { code: '10', type: 'structure' },
        { code: '69', type: 'membre' },
      ],
    },
    {
      intention: 'un gestionnaire de structure hors gouvernance n’a pas de périmètre',
      perimetreAttendu: null,
      role: 'gestionnaire_structure',
      scopes: [{ code: '10', type: 'structure' }],
    },
    {
      intention: 'un gestionnaire de région est limité aux départements de sa région',
      perimetreAttendu: { codesDepartement: ['01', '69'], type: 'departements' },
      role: 'gestionnaire_region',
      scopes: [
        { code: '84', type: 'region' },
        { code: '01', type: 'membre' },
        { code: '69', type: 'coporteur' },
      ],
    },
    {
      intention: 'un gestionnaire de région sans départements résolus n’a pas de périmètre',
      perimetreAttendu: null,
      role: 'gestionnaire_region',
      scopes: [{ code: '84', type: 'region' }],
    },
  ])('$intention', ({ perimetreAttendu, role, scopes }) => {
    // GIVEN
    const contexte = new Contexte(role, scopes)

    // WHEN
    const perimetre = perimetreRechercheDuContexte(contexte)

    // THEN
    expect(perimetre).toStrictEqual(perimetreAttendu)
  })
})

describe('périmètre de recherche territoriale des filtres d’un groupement', () => {
  it('un hub est limité aux départements de son territoire', async () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_groupement', [
      { code: '1', type: 'groupement' },
      { code: '01', type: 'territoire' },
      { code: '69', type: 'territoire' },
    ])

    // WHEN
    const perimetre = await perimetreRechercheDuGroupement(contexte, loaderDepartements({}))

    // THEN
    expect(perimetre).toStrictEqual({ codesDepartement: ['01', '69'], type: 'departements' })
  })

  it('un grand réseau est limité aux départements de ses structures', async () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_groupement', [{ code: '21', type: 'groupement' }])

    // WHEN
    const perimetre = await perimetreRechercheDuGroupement(contexte, loaderDepartements({ 21: ['33', '75'] }))

    // THEN
    expect(perimetre).toStrictEqual({ codesDepartement: ['33', '75'], type: 'departements' })
  })

  it('un gestionnaire de groupement sans groupement n’a aucun département', async () => {
    // GIVEN
    const contexte = new Contexte('gestionnaire_groupement', [])

    // WHEN
    const perimetre = await perimetreRechercheDuGroupement(contexte, loaderDepartements({}))

    // THEN
    expect(perimetre).toStrictEqual({ codesDepartement: [], type: 'departements' })
  })

  it('un autre rôle n’est pas concerné, et un groupement n’ouvre pas le périmètre du tableau de bord', async () => {
    // GIVEN
    const contexteRegion = new Contexte('gestionnaire_region', [{ code: '69', type: 'departement' }])
    const contexteGroupement = new Contexte('gestionnaire_groupement', [{ code: '69', type: 'territoire' }])

    // WHEN
    const perimetre = await perimetreRechercheDuGroupement(contexteRegion, loaderDepartements({}))

    // THEN
    expect(perimetre).toBeNull()
    expect(perimetreRechercheDuContexte(contexteGroupement)).toBeNull()
  })
})

function loaderDepartements(
  departementsParReseau: Readonly<Record<number, ReadonlyArray<string>>>
): DepartementsDuReseauLoader {
  return {
    async departementsDesStructuresDuReseau(groupementId: number): Promise<ReadonlyArray<string>> {
      return Promise.resolve(departementsParReseau[groupementId] ?? [])
    },
  }
}
