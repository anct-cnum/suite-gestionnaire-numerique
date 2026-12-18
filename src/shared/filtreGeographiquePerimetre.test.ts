import { describe, expect, it } from 'vitest'

import { peutFiltrerDansSonPerimetre } from './filtreGeographiquePerimetre'
import { buildFiltresListeAidants } from './filtresAidantsMediateursUtils'
import { buildFiltresLieuxInclusion } from './filtresLieuxInclusionUtils'
import { buildFiltresListeStructures } from './filtresListeStructuresUtils'
import { filtreGeographiquePostesEffectif } from './filtresPostesConseillerNumeriqueUtils'
import { TypologieRole } from '@/domain/Role'
import { epochTime } from '@/shared/testHelper'
import { ScopeFiltre } from '@/use-cases/queries/ResoudreContexte'

const scopeHub: ScopeFiltre = { codes: ['01', '69'], type: 'departemental' }
const scopeReseau: ScopeFiltre = { id: 21, type: 'reseau' }
// Filtre géographique non ouvert aux structures co-porteuses (#2457).
const scopeCoporteuse: ScopeFiltre = { codesCoportes: ['01', '69'], id: 7, type: 'structure_et_departements' }

describe('filtre géographique dans son périmètre (#2372 RG8)', () => {
  it.each<Readonly<{ attendu: boolean; role: TypologieRole; scope: ScopeFiltre }>>([
    { attendu: true, role: 'Gestionnaire région', scope: scopeHub },
    { attendu: true, role: 'Gestionnaire groupement', scope: scopeHub },
    { attendu: true, role: 'Gestionnaire groupement', scope: scopeReseau },
    { attendu: false, role: 'Gestionnaire région', scope: scopeReseau },
    { attendu: false, role: 'Gestionnaire département', scope: scopeHub },
    { attendu: false, role: 'Gestionnaire structure', scope: { id: 7, type: 'structure' } },
    { attendu: false, role: 'Gestionnaire structure', scope: scopeCoporteuse },
  ])('$role en scope $scope.type : $attendu', ({ attendu, role, scope }) => {
    expect(peutFiltrerDansSonPerimetre(role, scope)).toBe(attendu)
  })

  describe.each<
    Readonly<{
      filtreGeographique(
        params: Readonly<{ codeDepartement?: string; codeEpci?: string; codeRegion?: string }>,
        scope: ScopeFiltre
      ): unknown
      liste: string
    }>
  >([
    {
      filtreGeographique: (params, scope) =>
        buildFiltresListeStructures(params, scope, 'Gestionnaire groupement').geographique,
      liste: 'structures',
    },
    {
      filtreGeographique: (params, scope) =>
        buildFiltresLieuxInclusion(params, scope, 'Gestionnaire groupement', epochTime).geographique,
      liste: 'lieux',
    },
    {
      filtreGeographique: (params, scope) =>
        buildFiltresListeAidants(params, scope, 'Gestionnaire groupement').geographique,
      liste: 'aidants et médiateurs',
    },
  ])('liste des $liste pour un gestionnaire de groupement', ({ filtreGeographique }) => {
    it('un hub filtre sur un département de son territoire', () => {
      expect(filtreGeographique({ codeDepartement: '69' }, scopeHub)).toStrictEqual({
        code: '69',
        type: 'departement',
      })
    })

    it('un hub ne peut pas filtrer sur un département hors de son territoire', () => {
      expect(filtreGeographique({ codeDepartement: '75' }, scopeHub)).toBeUndefined()
    })

    it('un grand réseau filtre sur un département, recoupé avec ses structures par le loader', () => {
      expect(filtreGeographique({ codeDepartement: '75' }, scopeReseau)).toStrictEqual({
        code: '75',
        type: 'departement',
      })
    })

    it('l’EPCI prime sur le département', () => {
      expect(filtreGeographique({ codeDepartement: '69', codeEpci: '246900575' }, scopeReseau)).toStrictEqual({
        code: '246900575',
        type: 'epci',
      })
    })

    it('la région n’est pas proposée hors scope national', () => {
      expect(filtreGeographique({ codeRegion: '84' }, scopeReseau)).toBeUndefined()
    })
  })

  describe('postes conseiller numérique', () => {
    it('en scope national, région, département sans région et EPCI', () => {
      expect(
        filtreGeographiquePostesEffectif(
          { codeDepartement: '69', codeEpci: '246900575', codeRegion: '84' },
          { type: 'national' },
          'Administrateur dispositif'
        )
      ).toStrictEqual({ codeDepartement: undefined, codeEpci: '246900575', codeRegion: '84' })
    })

    it('un hub filtre sur un département de son territoire, jamais au-delà', () => {
      expect(
        filtreGeographiquePostesEffectif({ codeDepartement: '69' }, scopeHub, 'Gestionnaire groupement')
      ).toStrictEqual({ codeDepartement: '69', codeEpci: undefined, codeRegion: undefined })
      expect(
        filtreGeographiquePostesEffectif({ codeDepartement: '75' }, scopeHub, 'Gestionnaire groupement')
      ).toStrictEqual({ codeDepartement: undefined, codeEpci: undefined, codeRegion: undefined })
    })

    it('un grand réseau filtre sur un département et un EPCI, mais pas une région', () => {
      expect(
        filtreGeographiquePostesEffectif(
          { codeDepartement: '75', codeEpci: '246900575', codeRegion: '11' },
          scopeReseau,
          'Gestionnaire groupement'
        )
      ).toStrictEqual({ codeDepartement: '75', codeEpci: '246900575', codeRegion: undefined })
    })

    it('un gestionnaire de structure ne filtre pas', () => {
      expect(
        filtreGeographiquePostesEffectif(
          { codeDepartement: '75' },
          { id: 7, type: 'structure' },
          'Gestionnaire structure'
        )
      ).toStrictEqual({ codeDepartement: undefined, codeEpci: undefined, codeRegion: undefined })
    })
  })

  it('une structure co-porteuse ne filtre aucune liste par territoire, même sur un département qu’elle co-porte', () => {
    // GIVEN
    const params = { codeDepartement: '69', codeEpci: '246900575' }

    // WHEN
    const filtres = [
      buildFiltresListeStructures(params, scopeCoporteuse, 'Gestionnaire structure').geographique,
      buildFiltresLieuxInclusion(params, scopeCoporteuse, 'Gestionnaire structure', epochTime).geographique,
      buildFiltresListeAidants(params, scopeCoporteuse, 'Gestionnaire structure').geographique,
      filtreGeographiquePostesEffectif(params, scopeCoporteuse, 'Gestionnaire structure').codeDepartement,
    ]

    // THEN
    expect(filtres).toStrictEqual([undefined, undefined, undefined, undefined])
  })
})
