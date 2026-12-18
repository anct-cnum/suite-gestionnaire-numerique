import { RoleUtilisateur, UnUtilisateurReadModel } from './shared/UnUtilisateurReadModel'

export interface ScopeLoader {
  getDepartementCodeByStructureId(structureId: number): Promise<null | string>
  getDepartementsByGroupementId(groupementId: number): Promise<ReadonlyArray<string>>
  getDepartementsByRegionCode(codeRegion: string): Promise<ReadonlyArray<string>>
  getToutesAppartenancesParStructureId(structureId: number): Promise<
    ReadonlyArray<
      Readonly<{
        codeDepartement: string
        estCoporteur: boolean
      }>
    >
  >
}

// Périmètre de lecture des listes, fiches, exports, statistiques et tableau de bord (MIN-ADR-009).
// « structure_et_departements » : gestionnaire d'une structure co-porteuse, qui voit sa structure ∪ les
// départements qu'elle co-porte ; être simple membre d'une gouvernance n'ajoute rien (#2092, #2446).
export type ScopeFiltre =
  | Readonly<{ codes: ReadonlyArray<string>; type: 'departemental' }>
  | Readonly<{ codesCoportes: ReadonlyArray<string>; id: number; type: 'structure_et_departements' }>
  | Readonly<{ id: number; type: 'reseau' }>
  | Readonly<{ id: number; type: 'structure' }>
  | Readonly<{ type: 'national' }>

export class Contexte {
  readonly isBetaTesteur: boolean
  readonly isSuperAdmin: boolean
  readonly role: RoleUtilisateur
  readonly scopes: ReadonlyArray<Scope>

  constructor(role: RoleUtilisateur, scopes: ReadonlyArray<Scope>, isBetaTesteur = false, isSuperAdmin = false) {
    this.isBetaTesteur = isBetaTesteur
    this.isSuperAdmin = isSuperAdmin
    this.role = role
    this.scopes = scopes
  }

  aCesRoles(...roles: ReadonlyArray<RoleUtilisateur>): boolean {
    return roles.includes(this.role)
  }

  codeRegion(): null | string {
    const scopeRegion = this.scopes.find((scope) => scope.type === 'region')
    return scopeRegion !== undefined && 'code' in scopeRegion ? scopeRegion.code : null
  }

  codesDepartements(): ReadonlyArray<string> {
    const codes: Array<string> = []
    for (const scope of this.scopes) {
      if ((scope.type === 'coporteur' || scope.type === 'departement' || scope.type === 'membre') && 'code' in scope) {
        codes.push(scope.code)
      }
    }
    return codes
  }

  codesDepartementsCoportes(): ReadonlyArray<string> {
    return this.scopes.flatMap((scope) => (scope.type === 'coporteur' && 'code' in scope ? [scope.code] : []))
  }

  // Départements entiers du périmètre de lecture (tableau de bord, recherche de territoire, chiffres
  // départementaux) : ceux qu'un gestionnaire de structure co-porte, jamais ceux où sa structure n'est que
  // simple membre (MIN-ADR-009) ; les autres rôles gardent leurs départements.
  codesDepartementsDuPerimetre(): ReadonlyArray<string> {
    return this.role === 'gestionnaire_structure' ? this.codesDepartementsCoportes() : this.codesDepartements()
  }

  codeTerritoire(): string {
    if (this.estNational()) {
      return 'France'
    }

    const scope = this.scopes.find(
      (scope) => scope.type === 'departement' || scope.type === 'coporteur' || scope.type === 'membre'
    )

    if (scope && 'code' in scope) {
      return scope.code
    }

    return ''
  }

  estCoporteur(): boolean {
    return this.scopes.some((scope) => scope.type === 'coporteur')
  }

  estDansGouvernance(): boolean {
    return this.scopes.some((scope) => scope.type === 'coporteur' || scope.type === 'membre')
  }

  estGestionnaireStructureHorsGouvernance(): boolean {
    return this.role === 'gestionnaire_structure' && !this.estDansGouvernance()
  }

  estGestionnaireStructureSansCoportage(): boolean {
    return this.role === 'gestionnaire_structure' && !this.estCoporteur()
  }

  estNational(): boolean {
    return this.scopes.some((scope) => scope.type === 'france')
  }

  getScopes(niveau?: 'departemental' | 'national' | 'structure'): ReadonlyArray<Scope> {
    if (niveau === undefined) {
      return this.scopes
    }

    const typesByNiveau = {
      departemental: ['coporteur', 'departement', 'membre'],
      national: ['france'],
      structure: ['structure'],
    } as const

    return this.scopes.filter((scope) => (typesByNiveau[niveau] as ReadonlyArray<string>).includes(scope.type))
  }

  // Groupement (hub ou grand réseau) du gestionnaire ; 0 s'il n'en a pas : aucun groupement ne porte cet
  // identifiant, donc aucune structure ne lui est rattachée.
  idGroupement(): number {
    const scope = this.scopes.find((scope) => scope.type === 'groupement')
    return scope !== undefined && 'code' in scope ? parseInt(scope.code, 10) : 0
  }

  idStructure(): number {
    const scope = this.scopes.find((scope) => scope.type === 'structure')
    if (scope && 'code' in scope) {
      return parseInt(scope.code, 10)
    }
    return 0
  }

  nbGouvernances(): number {
    return this.scopes.filter(
      (scope) => scope.type === 'coporteur' || scope.type === 'departement' || scope.type === 'membre'
    ).length
  }

  // Modification des informations d'un aidant (fiche et action serveur, même règle) : celui qui gère sa
  // structure employeuse (département de l'adresse de l'employeur). Sans employeur, personne ne gère
  // l'aidant : seul un administrateur peut le modifier.
  peutGererAidant(structureEmployeuseId: null | number, codeDepartementEmployeur: null | string): boolean {
    if (structureEmployeuseId === null) {
      return this.estNational()
    }
    return this.peutGererStructure(
      structureEmployeuseId,
      codeDepartementEmployeur === null ? [] : [codeDepartementEmployeur]
    )
  }

  peutGererGouvernance(codeDepartement: string): boolean {
    return this.scopes.some(
      (scope) =>
        scope.type === 'france' ||
        ((scope.type === 'coporteur' || scope.type === 'departement') &&
          'code' in scope &&
          scope.code === codeDepartement)
    )
  }

  // Périmètre d'un réseau (#2442, #2444) : son gestionnaire y ajoute et en détache des structures ;
  // l'administrateur le fait pour tous les réseaux (#2399). Le type du réseau est contrôlé par la commande.
  peutGererLeReseau(groupementId: number): boolean {
    if (this.aCesRoles('administrateur_dispositif')) {
      return true
    }
    return this.aCesRoles('gestionnaire_groupement') && groupementId !== 0 && this.idGroupement() === groupementId
  }

  // Gestion des lieux d'inclusion (création, édition, suppression, visibilité carto) :
  // ouverte à tous les rôles de gestion depuis #1716. Le flag bêta qui la refermait
  // pendant la recette n'est plus consulté. Les groupements suivent la même règle (MIN-ADR-008).
  //
  // Ce qui gouverne les droits reste en aval : LieuInclusion.peutEtreModifiePar contrôle
  // le périmètre lieu par lieu, et la création n'en contrôle aucun (décision produit
  // #2226, voir LieuInclusion.peutEtreCreePar). Cette méthode demeure le point unique
  // où refermer la fonctionnalité si l'ANCT revenait sur la décision.
  peutGererLesLieux(): boolean {
    return true
  }

  peutGererStructure(structureId: number, codesDepartements: ReadonlyArray<string>): boolean {
    return this.scopes.some(
      (scope) =>
        scope.type === 'france' ||
        (scope.type === 'structure' && 'code' in scope && scope.code === String(structureId)) ||
        ((scope.type === 'coporteur' || scope.type === 'departement') &&
          'code' in scope &&
          codesDepartements.includes(scope.code))
    )
  }

  // Membres d'une gouvernance et contacts de ces membres : admins, gestionnaire du département, structures membres
  // confirmées (coporteur ou non) et gestionnaire de la région (qui a les droits d'un membre sur ses départements)
  peutVoirGouvernance(codeDepartement: string): boolean {
    return this.estNational() || this.codesDepartements().includes(codeDepartement)
  }

  scopeFiltre(): ScopeFiltre {
    if (this.estNational()) {
      return { type: 'national' }
    }
    if (this.role === 'gestionnaire_groupement') {
      return this.scopeFiltreGroupement()
    }
    if (this.role === 'gestionnaire_structure') {
      return this.estCoporteur()
        ? { codesCoportes: this.codesDepartementsCoportes(), id: this.idStructure(), type: 'structure_et_departements' }
        : { id: this.idStructure(), type: 'structure' }
    }
    return { codes: this.codesDepartements(), type: 'departemental' }
  }

  // Un hub voit son territoire, un grand réseau ses structures (DS-ADR-005). Sans territoire ni structure,
  // le filtre « reseau » ne ramène rien : un périmètre vide ne doit jamais ouvrir la vue nationale.
  private scopeFiltreGroupement(): ScopeFiltre {
    const codes = this.scopes.flatMap((scope) => (scope.type === 'territoire' && 'code' in scope ? [scope.code] : []))
    if (codes.length > 0) {
      return { codes, type: 'departemental' }
    }
    return { id: this.idGroupement(), type: 'reseau' }
  }
}

export async function resoudreContexte(
  utilisateur: UnUtilisateurReadModel,
  scopeLoader: ScopeLoader
): Promise<Contexte> {
  const scopes = await construireScopes(utilisateur, scopeLoader)
  return new Contexte(utilisateur.role.type, scopes, utilisateur.isBetaTesteur, utilisateur.isSuperAdmin)
}

export type Scope =
  | Readonly<{
      code: string
      type: 'coporteur' | 'departement' | 'groupement' | 'membre' | 'region' | 'structure' | 'territoire'
    }>
  | Readonly<{ type: 'france' }>

async function construireScopes(
  utilisateur: UnUtilisateurReadModel,
  scopeLoader: ScopeLoader
): Promise<ReadonlyArray<Scope>> {
  const scopes: Array<Scope> = []

  if (utilisateur.role.type === 'administrateur_dispositif') {
    scopes.push({ type: 'france' })
  }

  if (utilisateur.role.type === 'gestionnaire_region' && utilisateur.regionCode !== null) {
    scopes.push({ code: utilisateur.regionCode, type: 'region' })
    scopes.push(...(await scopesDepartementsDeLaRegion(utilisateur.regionCode, utilisateur.structureId, scopeLoader)))
    // Scope structure seul (menu « Ma structure ») : les appartenances aux gouvernances sont déjà
    // fusionnées par département dans scopesDepartementsDeLaRegion.
    if (utilisateur.structureId !== null) {
      scopes.push({ code: String(utilisateur.structureId), type: 'structure' })
    }
  }

  if (utilisateur.role.type === 'gestionnaire_departement' && utilisateur.departementCode !== null) {
    scopes.push({ code: utilisateur.departementCode, type: 'departement' })
    // Scope structure seul, sans les appartenances aux gouvernances : la structure de rattachement
    // (souvent une préfecture, membre de sa gouvernance) ne doit pas ajouter de scope membre/coporteur
    // qui ferait basculer nbGouvernances() et le menu Gouvernance.
    if (utilisateur.structureId !== null) {
      scopes.push({ code: String(utilisateur.structureId), type: 'structure' })
    }
  }

  // « territoire » et non « departement » : un hub consulte son territoire, il n'y gère rien et n'y a
  // aucune gouvernance. Sa structure de rattachement éventuelle ne lui donne aucun droit (aucun héritage).
  if (utilisateur.role.type === 'gestionnaire_groupement' && utilisateur.groupementId !== null) {
    scopes.push({ code: String(utilisateur.groupementId), type: 'groupement' })
    const departements = await scopeLoader.getDepartementsByGroupementId(utilisateur.groupementId)
    scopes.push(...departements.map((code) => ({ code, type: 'territoire' as const })))
  }

  if (utilisateur.structureId !== null && utilisateur.role.type === 'gestionnaire_structure') {
    scopes.push({ code: String(utilisateur.structureId), type: 'structure' })
    scopes.push(...(await scopesAppartenancesGouvernance(utilisateur.structureId, scopeLoader)))
  }

  return scopes
}

// Le gestionnaire région voit toutes les gouvernances de sa région avec les droits d'un membre ;
// il n'a les droits de gestion (scope coporteur) que sur les départements où sa structure de
// rattachement est membre coporteur de la gouvernance. Les appartenances hors région sont ignorées.
async function scopesDepartementsDeLaRegion(
  codeRegion: string,
  structureId: null | number,
  scopeLoader: ScopeLoader
): Promise<ReadonlyArray<Scope>> {
  const departements = await scopeLoader.getDepartementsByRegionCode(codeRegion)
  const typeParDepartement = new Map<string, 'coporteur' | 'membre'>(departements.map((code) => [code, 'membre']))

  if (structureId !== null) {
    const appartenances = await scopeLoader.getToutesAppartenancesParStructureId(structureId)
    for (const appartenance of appartenances) {
      if (appartenance.estCoporteur && typeParDepartement.has(appartenance.codeDepartement)) {
        typeParDepartement.set(appartenance.codeDepartement, 'coporteur')
      }
    }
  }

  return Array.from(typeParDepartement, ([code, type]) => ({ code, type }))
}

async function scopesAppartenancesGouvernance(
  structureId: number,
  scopeLoader: ScopeLoader
): Promise<ReadonlyArray<Scope>> {
  const appartenances = await scopeLoader.getToutesAppartenancesParStructureId(structureId)

  return appartenances.map((appartenance) => ({
    code: appartenance.codeDepartement,
    type: appartenance.estCoporteur ? ('coporteur' as const) : ('membre' as const),
  }))
}
