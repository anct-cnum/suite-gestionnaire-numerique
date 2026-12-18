import { ScopeFiltre } from './ResoudreContexte'
import { CouleurFraicheur } from '@/shared/fraicheur'

export type FiltreGeographiqueLieux = Readonly<{
  code: string
  type: 'departement' | 'epci' | 'region'
}>

export type StatutLieux = 'actif' | 'archive'

export type FiltresListeLieux = Readonly<{
  // La date de référence accompagne le statut pour que le gateway calcule les mêmes seuils que l'affichage (RG7 #1488).
  fraicheur?: Readonly<{ couleur: CouleurFraicheur; now: Date }>
  frr?: boolean
  geographique?: FiltreGeographiqueLieux
  horsZonePrioritaire?: boolean
  nom?: string
  pagination: Readonly<{ limite: number; page: number }>
  qpv?: boolean
  scopeFiltre: ScopeFiltre
  statut: StatutLieux
}>

export interface RecupererLieuxInclusionReadModel {
  lieux: Array<LieuInclusionNumeriqueItem>
  limite: number
  page: number
  total: number
  totalActifs: number
  totalArchives: number
  totalConseillerNumerique: number
  totalLabellise: number
  totalSansRecherche: number
  totalVisibleCartographie: number
}

export interface LieuInclusionNumeriqueItem {
  code_insee: string
  code_postal: string
  deleted_at: Date | null
  est_frr: boolean
  est_qpv: boolean
  id: string
  nb_accompagnements_ac: number
  nb_accompagnements_coop: number
  nom: string
  nom_commune: string
  nom_voie: null | string
  numero_voie: null | string
  structure_cartographie_nationale_id: null | string
  // Lieu porté par la Coop numérique : lecture seule dans MIN (#1951).
  structure_coop_id: null | string
  typologies: Array<string>
  updated_at: Date | null
  visible_pour_cartographie_nationale: boolean | null
}

export interface RecupererLieuxInclusionPort {
  getLieux(filtres: FiltresListeLieux): Promise<RecupererLieuxInclusionReadModel>
}
