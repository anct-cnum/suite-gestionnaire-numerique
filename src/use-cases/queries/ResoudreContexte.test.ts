import { describe, expect, it } from 'vitest'

import { Contexte, resoudreContexte, ScopeLoader } from './ResoudreContexte'
import { UnUtilisateurReadModel } from './shared/UnUtilisateurReadModel'
import { epochTime } from '@/shared/testHelper'

describe('résoudre contexte - scopes', () => {
  it('un administrateur dispositif a le scope france', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('administrateur_dispositif')

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopes).toStrictEqual([{ type: 'france' }])
  })

  it('un gestionnaire département a le scope département', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '69' })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopes).toStrictEqual([{ code: '69', type: 'departement' }])
  })

  it('un gestionnaire région sans structure a le scope région et un scope membre par département de sa région', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84' })
    const loader = loaderStub({ departementsDeLaRegion: ['01', '69'] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '84', type: 'region' },
      { code: '01', type: 'membre' },
      { code: '69', type: 'membre' },
    ])
    expect(contexte.codesDepartements()).toStrictEqual(['01', '69'])
    expect(contexte.scopeFiltre()).toStrictEqual({ codes: ['01', '69'], type: 'departemental' })
    expect(contexte.nbGouvernances()).toBe(2)
  })

  it('un gestionnaire région dont la structure est coporteur a un scope coporteur sur ce département, membre ailleurs', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84', structureId: 42 })
    const loader = loaderStub({
      appartenances: [
        { codeDepartement: '69', estCoporteur: true },
        { codeDepartement: '01', estCoporteur: false },
      ],
      departementsDeLaRegion: ['01', '38', '69'],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '84', type: 'region' },
      { code: '01', type: 'membre' },
      { code: '38', type: 'membre' },
      { code: '69', type: 'coporteur' },
      { code: '42', type: 'structure' },
    ])
    expect(contexte.nbGouvernances()).toBe(3)
    expect(contexte.estCoporteur()).toBe(true)
    expect(contexte.scopeFiltre()).toStrictEqual({ codes: ['01', '38', '69'], type: 'departemental' })
    expect(contexte.codesDepartementsDuPerimetre()).toStrictEqual(['01', '38', '69'])
  })

  it('un gestionnaire région ignore les appartenances de sa structure hors de sa région', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84', structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '75', estCoporteur: true }],
      departementsDeLaRegion: ['01', '69'],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '84', type: 'region' },
      { code: '01', type: 'membre' },
      { code: '69', type: 'membre' },
      { code: '42', type: 'structure' },
    ])
  })

  it('un gestionnaire région avec structure de rattachement reçoit un scope structure (menu « Ma structure »)', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84', structureId: 42 })
    const loader = loaderStub({ departementsDeLaRegion: ['01'] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.idStructure()).toBe(42)
  })

  it('un gestionnaire groupement a un scope vide', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_groupement')

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopes).toStrictEqual([])
  })

  it('un gestionnaire structure co-porteur a les scopes structure et coporteur', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '75', estCoporteur: true }],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '42', type: 'structure' },
      { code: '75', type: 'coporteur' },
    ])
  })

  it('un gestionnaire structure membre simple a les scopes structure et membre', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '64', estCoporteur: false }],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '42', type: 'structure' },
      { code: '64', type: 'membre' },
    ])
  })

  it('un gestionnaire structure multi-appartenance a tous ses scopes', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [
        { codeDepartement: '64', estCoporteur: false },
        { codeDepartement: '75', estCoporteur: true },
      ],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '42', type: 'structure' },
      { code: '64', type: 'membre' },
      { code: '75', type: 'coporteur' },
    ])
  })

  it('un gestionnaire département avec une structure reçoit les scopes département et structure, sans les appartenances de la structure aux gouvernances', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '75', structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '64', estCoporteur: true }],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopes).toStrictEqual([
      { code: '75', type: 'departement' },
      { code: '42', type: 'structure' },
    ])
    expect(contexte.nbGouvernances()).toBe(1)
    expect(contexte.idStructure()).toBe(42)
  })

  it('un gestionnaire département sans structure ne reçoit que le scope département', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '75', structureId: null })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopes).toStrictEqual([{ code: '75', type: 'departement' }])
    expect(contexte.idStructure()).toBe(0)
  })

  it('un gestionnaire structure sans structure a un scope vide', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: null })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopes).toStrictEqual([])
  })

  it.each([
    {
      attendu: true,
      intention: 'un administrateur modifie un aidant sans employeur',
      role: 'administrateur_dispositif',
    },
    {
      attendu: false,
      intention: 'un gestionnaire de département ne modifie pas un aidant sans employeur',
      role: 'gestionnaire_departement',
    },
    {
      attendu: false,
      intention: 'un gestionnaire de structure ne modifie pas un aidant sans employeur',
      role: 'gestionnaire_structure',
    },
  ] as const)('peutGererAidant — $intention', async ({ attendu, role }) => {
    // GIVEN
    const utilisateur = utilisateurAvecRole(role, { departementCode: '15', structureId: 42 })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererAidant(null, null)).toBe(attendu)
  })

  it('peutGererAidant — avec employeur, même règle que la gestion de la structure employeuse', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '15' })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererAidant(42, '15')).toBe(true)
    expect(contexte.peutGererAidant(42, '93')).toBe(false)
    expect(contexte.peutGererAidant(42, null)).toBe(false)
  })

  it('peutGererStructure — admin peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('administrateur_dispositif')
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, ['15'])).toBe(true)
  })

  it('peutGererStructure — gestionnaire structure de la bonne structure peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, [])).toBe(true)
  })

  it('peutGererStructure — gestionnaire structure d une autre structure ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 99 })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, [])).toBe(false)
  })

  it('peutGererStructure — gestionnaire département du bon code peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '15' })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, ['15'])).toBe(true)
  })

  it('peutGererStructure — gestionnaire département d un autre code ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '93' })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, ['15'])).toBe(false)
  })

  it('peutGererStructure — coporteur du bon département peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 99 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '15', estCoporteur: true }] })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, ['15'])).toBe(true)
  })

  it('peutGererStructure — coporteur d un autre département ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 99 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '93', estCoporteur: true }] })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererStructure(42, ['15'])).toBe(false)
  })

  it('peutGererGouvernance — admin peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('administrateur_dispositif')
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(true)
  })

  it('peutGererGouvernance — gestionnaire département du bon code peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '15' })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(true)
  })

  it('peutGererGouvernance — gestionnaire département d un autre code ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '93' })
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(false)
  })

  it('peutGererGouvernance — gestionnaire structure coporteur du bon département peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '15', estCoporteur: true }] })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(true)
  })

  it('peutGererGouvernance — gestionnaire structure coporteur d un autre département ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '93', estCoporteur: true }] })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(false)
  })

  it('peutGererGouvernance — gestionnaire structure membre simple ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '15', estCoporteur: false }] })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(false)
  })

  it('peutGererGouvernance — gestionnaire région non coporteur ne peut pas gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84' })
    const contexte = await resoudreContexte(utilisateur, loaderStub({ departementsDeLaRegion: ['15'] }))

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(false)
  })

  it('peutGererGouvernance — gestionnaire région dont la structure est coporteur du département peut gérer', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_region', { regionCode: '84', structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '15', estCoporteur: true }],
      departementsDeLaRegion: ['15', '43'],
    })
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutGererGouvernance('15')).toBe(true)
    expect(contexte.peutGererGouvernance('43')).toBe(false)
  })

  // Membres d'une gouvernance et export de leurs contacts : réservés aux admins, au gestionnaire du département,
  // aux structures membres confirmées (coporteur ou non) et au gestionnaire de la région
  it.each([
    {
      attendu: true,
      intention: 'un administrateur peut voir toutes les gouvernances',
      loader: loaderStub(),
      utilisateur: utilisateurAvecRole('administrateur_dispositif'),
    },
    {
      attendu: true,
      intention: 'un gestionnaire département peut voir la gouvernance de son département',
      loader: loaderStub(),
      utilisateur: utilisateurAvecRole('gestionnaire_departement', { departementCode: '15' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire département ne peut pas voir la gouvernance d’un autre département',
      loader: loaderStub(),
      utilisateur: utilisateurAvecRole('gestionnaire_departement', { departementCode: '93' }),
    },
    {
      attendu: true,
      intention: 'un gestionnaire structure membre simple peut voir la gouvernance',
      loader: loaderStub({ appartenances: [{ codeDepartement: '15', estCoporteur: false }] }),
      utilisateur: utilisateurAvecRole('gestionnaire_structure', { structureId: 42 }),
    },
    {
      attendu: true,
      intention: 'un gestionnaire structure coporteur peut voir la gouvernance',
      loader: loaderStub({ appartenances: [{ codeDepartement: '15', estCoporteur: true }] }),
      utilisateur: utilisateurAvecRole('gestionnaire_structure', { structureId: 42 }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire structure membre d’une autre gouvernance ne peut pas la voir',
      loader: loaderStub({ appartenances: [{ codeDepartement: '93', estCoporteur: false }] }),
      utilisateur: utilisateurAvecRole('gestionnaire_structure', { structureId: 42 }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire structure hors gouvernance ne peut pas la voir',
      loader: loaderStub(),
      utilisateur: utilisateurAvecRole('gestionnaire_structure', { structureId: 42 }),
    },
    {
      attendu: true,
      intention: 'un gestionnaire région peut voir une gouvernance de sa région',
      loader: loaderStub({ departementsDeLaRegion: ['15'] }),
      utilisateur: utilisateurAvecRole('gestionnaire_region', { regionCode: '84' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire région ne peut pas voir une gouvernance hors de sa région',
      loader: loaderStub({ departementsDeLaRegion: ['43'] }),
      utilisateur: utilisateurAvecRole('gestionnaire_region', { regionCode: '84' }),
    },
    {
      attendu: false,
      intention: 'un gestionnaire groupement ne peut pas voir la gouvernance',
      loader: loaderStub(),
      utilisateur: utilisateurAvecRole('gestionnaire_groupement'),
    },
  ])('peutVoirGouvernance — $intention', async ({ attendu, loader, utilisateur }) => {
    // GIVEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // WHEN / THEN
    expect(contexte.peutVoirGouvernance('15')).toBe(attendu)
  })

  it('scopeFiltre — administrateur dispositif retourne national', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('administrateur_dispositif')

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ type: 'national' })
  })

  it('scopeFiltre — gestionnaire département retourne son code', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '69' })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codes: ['69'], type: 'departemental' })
  })

  it('scopeFiltre — gestionnaire structure coporteur retourne sa structure et les seuls départements co-portés', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [
        { codeDepartement: '64', estCoporteur: false },
        { codeDepartement: '75', estCoporteur: true },
      ],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codesCoportes: ['75'], id: 42, type: 'structure_et_departements' })
  })

  it('scopeFiltre — gestionnaire structure membre simple retourne son id de structure', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [{ codeDepartement: '64', estCoporteur: false }],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ id: 42, type: 'structure' })
  })

  it('scopeFiltre — gestionnaire structure sans gouvernance retourne son id de structure', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ id: 42, type: 'structure' })
  })

  it('estCoporteur — gestionnaire structure coporteur retourne true', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '75', estCoporteur: true }] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.estCoporteur()).toBe(true)
  })

  it('estCoporteur — gestionnaire structure membre simple retourne false', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '75', estCoporteur: false }] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.estCoporteur()).toBe(false)
  })

  it('estCoporteur — gestionnaire structure sans gouvernance retourne false', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.estCoporteur()).toBe(false)
  })

  it('le contexte contient le rôle de l utilisateur', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '69' })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.role).toBe('gestionnaire_departement')
  })
})

function utilisateurAvecRole(
  type: UnUtilisateurReadModel['role']['type'],
  overrides: Partial<
    Pick<UnUtilisateurReadModel, 'departementCode' | 'groupementId' | 'regionCode' | 'structureId'>
  > = {}
): UnUtilisateurReadModel {
  return {
    departementCode: overrides.departementCode ?? null,
    derniereConnexion: epochTime,
    displayMenusPilotage: false,
    email: 'test@example.com',
    groupementId: overrides.groupementId ?? null,
    inviteLe: epochTime,
    isActive: true,
    isBetaTesteur: false,
    isGestionnaireDepartement: type === 'gestionnaire_departement',
    isSuperAdmin: false,
    nom: 'Doe',
    prenom: 'John',
    regionCode: overrides.regionCode ?? null,
    role: {
      categorie: 'anct',
      doesItBelongToGroupeAdmin: type === 'administrateur_dispositif',
      nom: type,
      organisation: 'Test',
      rolesGerables: [],
      type,
    },
    structureId: overrides.structureId ?? null,
    telephone: '',
    uid: 1,
  }
}

describe('contexte - espace groupement (#2372)', () => {
  it('un hub filtre sur les départements de son territoire', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('gestionnaire_groupement', { groupementId: 16 }),
      loaderStub({ departementsDuGroupement: ['18', '28'] })
    )

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codes: ['18', '28'], type: 'departemental' })
  })

  it('un grand réseau filtre sur ses structures', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('gestionnaire_groupement', { groupementId: 21 }),
      loaderStub()
    )

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ id: 21, type: 'reseau' })
  })

  it('un gestionnaire sans groupement n’a aucun périmètre, jamais la vue nationale', async () => {
    // WHEN
    const contexte = await resoudreContexte(utilisateurAvecRole('gestionnaire_groupement'), loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ id: 0, type: 'reseau' })
  })

  it('un hub n’hérite d’aucun droit : ni gestion, ni gouvernance, ni structure', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('gestionnaire_groupement', { groupementId: 16, structureId: 42 }),
      loaderStub({
        appartenances: [{ codeDepartement: '28', estCoporteur: true }],
        departementsDuGroupement: ['28'],
      })
    )

    // THEN
    expect(contexte.peutGererStructure(42, ['28'])).toBe(false)
    expect(contexte.peutGererGouvernance('28')).toBe(false)
    expect(contexte.peutVoirGouvernance('28')).toBe(false)
    expect(contexte.nbGouvernances()).toBe(0)
    expect(contexte.idStructure()).toBe(0)
  })
})

// Le type du réseau (hub ou grand réseau) n'est pas porté par le contexte : il est contrôlé par la commande.
describe('contexte - gestion du périmètre d’un réseau (#2442, #2444, #2473)', () => {
  it('le gestionnaire d’un groupement gère le périmètre de son groupement', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('gestionnaire_groupement', { groupementId: 21 }),
      loaderStub()
    )

    // THEN
    expect(contexte.peutGererLeReseau(21)).toBe(true)
  })

  it('le gestionnaire d’un groupement ne gère pas le périmètre d’un autre groupement', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('gestionnaire_groupement', { groupementId: 21 }),
      loaderStub()
    )

    // THEN
    expect(contexte.peutGererLeReseau(22)).toBe(false)
  })

  it('un gestionnaire sans groupement ne gère aucun réseau', async () => {
    // WHEN
    const contexte = await resoudreContexte(utilisateurAvecRole('gestionnaire_groupement'), loaderStub())

    // THEN
    expect(contexte.peutGererLeReseau(0)).toBe(false)
  })

  it('un administrateur ne gère le périmètre d’aucun réseau (#2473, RG2)', async () => {
    // WHEN
    const contexte = await resoudreContexte(
      utilisateurAvecRole('administrateur_dispositif', { groupementId: 21 }),
      loaderStub()
    )

    // THEN
    expect(contexte.peutGererLeReseau(21)).toBe(false)
  })

  it.each([
    { intention: 'un gestionnaire de structure', role: 'gestionnaire_structure' as const },
    { intention: 'un gestionnaire de département', role: 'gestionnaire_departement' as const },
    { intention: 'un gestionnaire de région', role: 'gestionnaire_region' as const },
  ])('$intention ne gère aucun réseau', async ({ role }) => {
    // WHEN
    const contexte = await resoudreContexte(utilisateurAvecRole(role, { groupementId: 21 }), loaderStub())

    // THEN
    expect(contexte.peutGererLeReseau(21)).toBe(false)
  })
})

type AppartenanceStub = Readonly<{ codeDepartement: string; estCoporteur: boolean }>

function loaderStub(
  options: Readonly<{
    appartenances?: ReadonlyArray<AppartenanceStub>
    departementCode?: string
    departementsDeLaRegion?: ReadonlyArray<string>
    departementsDuGroupement?: ReadonlyArray<string>
  }> = {}
): ScopeLoader {
  return {
    getDepartementCodeByStructureId: vi
      .fn<() => Promise<null | string>>()
      .mockResolvedValue(options.departementCode ?? null),
    getDepartementsByGroupementId: vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValue(options.departementsDuGroupement ?? []),
    getDepartementsByRegionCode: vi
      .fn<() => Promise<ReadonlyArray<string>>>()
      .mockResolvedValue(options.departementsDeLaRegion ?? []),
    getToutesAppartenancesParStructureId: vi
      .fn<() => Promise<ReadonlyArray<AppartenanceStub>>>()
      .mockResolvedValue(options.appartenances ?? []),
  }
}

// La porte bêta de la recette est retirée (#1716) : la gestion des lieux est ouverte à tous
// les rôles de gestion, que le flag bêta soit posé ou non. Le périmètre reste contrôlé lieu
// par lieu par LieuInclusion.peutEtreModifiePar ; la création n'en contrôle aucun (#2226).
describe('contexte - gestion des lieux d’inclusion (#1951, ouverte par #1716)', () => {
  it.each([
    {
      attendu: true,
      intention: 'un administrateur dispositif, même hors bêta',
      isBetaTesteur: false,
      role: 'administrateur_dispositif' as const,
    },
    {
      attendu: true,
      intention: 'un gestionnaire département bêta-testeur',
      isBetaTesteur: true,
      role: 'gestionnaire_departement' as const,
    },
    {
      attendu: true,
      intention: 'un gestionnaire département hors bêta',
      isBetaTesteur: false,
      role: 'gestionnaire_departement' as const,
    },
    {
      attendu: true,
      intention: 'un gestionnaire structure hors bêta',
      isBetaTesteur: false,
      role: 'gestionnaire_structure' as const,
    },
    {
      attendu: true,
      intention: 'un gestionnaire région hors bêta',
      isBetaTesteur: false,
      role: 'gestionnaire_region' as const,
    },
    {
      attendu: true,
      intention: 'un gestionnaire groupement : ses lieux, comme les autres rôles (MIN-ADR-008)',
      isBetaTesteur: true,
      role: 'gestionnaire_groupement' as const,
    },
  ])('$intention peut gérer les lieux : $attendu', ({ attendu, isBetaTesteur, role }) => {
    // GIVEN
    const contexte = new Contexte(role, [], isBetaTesteur)

    // WHEN
    const peutGerer = contexte.peutGererLesLieux()

    // THEN
    expect(peutGerer).toBe(attendu)
  })
})

// Périmètre de lecture (#2092, MIN-ADR-009) : un gestionnaire de structure voit sa structure ∪ les départements
// qu'il co-porte, pour les lieux comme pour les structures, aidants, postes, statistiques et tableau de bord ;
// être simple membre d'une gouvernance n'ajoute rien.
describe('périmètre de lecture d’un gestionnaire de structure (#2092, #2446)', () => {
  it.each([
    {
      appartenances: [],
      attendu: { id: 42, type: 'structure' },
      intention: 'hors gouvernance, voit les lieux de sa structure',
    },
    {
      appartenances: [{ codeDepartement: '26', estCoporteur: false }],
      attendu: { id: 42, type: 'structure' },
      intention: 'simple membre, voit les lieux de sa structure comme hors gouvernance',
    },
  ])('un gestionnaire structure $intention', async ({ appartenances, attendu }) => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub({ appartenances }))

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual(attendu)
  })

  it('un gestionnaire département voit les lieux de son département', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '05', structureId: 42 })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codes: ['05'], type: 'departemental' })
  })

  it('un administrateur voit tous les lieux', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('administrateur_dispositif')

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub())

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ type: 'national' })
  })

  it('un gestionnaire structure co-porteur voit les lieux du département co-porté et ceux de sa structure', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '05', estCoporteur: true }] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codesCoportes: ['05'], id: 42, type: 'structure_et_departements' })
  })

  it('un gestionnaire structure co-porteur d’une gouvernance et membre d’une autre ne voit en plus que le département co-porté', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [
        { codeDepartement: '05', estCoporteur: true },
        { codeDepartement: '26', estCoporteur: false },
      ],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.scopeFiltre()).toStrictEqual({ codesCoportes: ['05'], id: 42, type: 'structure_et_departements' })
  })

  it.each([
    {
      appartenances: [
        { codeDepartement: '05', estCoporteur: true },
        { codeDepartement: '26', estCoporteur: false },
      ],
      attendu: ['05'],
      intention: 'co-porteur d’une gouvernance et membre d’une autre : le seul département co-porté',
    },
    {
      appartenances: [{ codeDepartement: '26', estCoporteur: false }],
      attendu: [],
      intention: 'simple membre : aucun département',
    },
    {
      appartenances: [],
      attendu: [],
      intention: 'hors gouvernance : aucun département',
    },
  ])('départements du périmètre d’un gestionnaire structure $intention', async ({ appartenances, attendu }) => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loaderStub({ appartenances }))

    // THEN
    expect(contexte.codesDepartementsDuPerimetre()).toStrictEqual(attendu)
  })

  it('départements du périmètre d’un gestionnaire département : le sien, sans les appartenances de sa structure', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_departement', { departementCode: '05', structureId: 42 })
    const loader = loaderStub({ appartenances: [{ codeDepartement: '26', estCoporteur: true }] })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.codesDepartementsDuPerimetre()).toStrictEqual(['05'])
  })

  it('un gestionnaire structure co-porteur garde ses droits de gouvernance de simple membre', async () => {
    // GIVEN
    const utilisateur = utilisateurAvecRole('gestionnaire_structure', { structureId: 42 })
    const loader = loaderStub({
      appartenances: [
        { codeDepartement: '05', estCoporteur: true },
        { codeDepartement: '26', estCoporteur: false },
      ],
    })

    // WHEN
    const contexte = await resoudreContexte(utilisateur, loader)

    // THEN
    expect(contexte.peutVoirGouvernance('26')).toBe(true)
    expect(contexte.codesDepartements()).toStrictEqual(['05', '26'])
    expect(contexte.nbGouvernances()).toBe(2)
  })
})
