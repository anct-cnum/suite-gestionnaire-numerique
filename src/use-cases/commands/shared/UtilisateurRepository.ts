import { Utilisateur, UtilisateurUidState } from '@/domain/Utilisateur'

export interface GetUtilisateurRepository {
  get(uid: UtilisateurUidState['value']): Promise<Utilisateur>
}

export interface DropUtilisateurRepository {
  drop(utilisateur: Utilisateur): Promise<boolean>
}

export interface UpdateUtilisateurRepository {
  update(utilisateur: Utilisateur): Promise<void>
}

export interface UpdateUtilisateurSsoIdRepository {
  updateSsoId(email: string, ssoId: string): Promise<void>
}

export interface UpdateDepartementUtilisateurRepository {
  updateDepartement(uid: UtilisateurUidState['value'], codeDepartement: string): Promise<void>
}

export interface UpdateGroupementUtilisateurRepository {
  updateGroupement(uid: UtilisateurUidState['value'], idGroupement: number): Promise<void>
}

export interface UpdateRegionUtilisateurRepository {
  updateRegion(uid: UtilisateurUidState['value'], codeRegion: string): Promise<void>
}

export interface UpdateStructureUtilisateurRepository {
  updateStructure(uid: UtilisateurUidState['value'], idStructure: null | number): Promise<void>
}

export interface AddUtilisateurRepository {
  add(utilisateur: Utilisateur): Promise<boolean>
}

export interface FindUtilisateurByEmailRepository {
  findByEmail(email: string): Promise<undefined | Utilisateur>
}

export interface UtilisateurRepository
  extends
    AddUtilisateurRepository,
    DropUtilisateurRepository,
    FindUtilisateurByEmailRepository,
    GetUtilisateurRepository,
    UpdateDepartementUtilisateurRepository,
    UpdateGroupementUtilisateurRepository,
    UpdateRegionUtilisateurRepository,
    UpdateStructureUtilisateurRepository,
    UpdateUtilisateurRepository {}
