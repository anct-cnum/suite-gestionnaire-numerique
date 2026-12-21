import { formaterEnDateFrancaise } from './shared/date'
import { LabelValue } from './shared/labels'
import { formaterEnNombreFrancais } from './shared/number'
import { TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import { DepartementsParRegionReadModel } from '@/use-cases/queries/ListerDepartementsParRegion'
import {
  GroupementDeLaListeReadModel,
  GroupementReadModel,
  GroupementsReadModel,
  StructureDuReseauReadModel,
} from '@/use-cases/queries/RecupererLesGroupements'

export function groupementsPresenter(readModel: GroupementsReadModel, parPage: number): GroupementsViewModel {
  const nombreDeGroupements = readModel.nombreDeGrandsReseaux + readModel.nombreDeHubs

  return {
    afficherLaPagination: readModel.total > parPage,
    groupements: readModel.groupements.map((groupement) => ({
      id: groupement.id,
      // Un hub n'a pas de fiche (#2473, RG3).
      lien: groupement.type === 'grand_reseau' ? `/groupements/${groupement.id}` : null,
      nom: groupement.nom,
      nombreDeGestionnaires: formaterEnNombreFrancais(groupement.nombreDeGestionnaires),
      nombreDeStructures: formaterEnNombreFrancais(groupement.nombreDeStructures),
      perimetre: perimetre(groupement),
      structureDeRattachement: structureDeRattachement(groupement),
      type: libellesType[groupement.type],
    })),
    synthese: {
      grandsReseaux: formaterEnNombreFrancais(readModel.nombreDeGrandsReseaux),
      hubs: formaterEnNombreFrancais(readModel.nombreDeHubs),
      surLeTotal: `Sur ${formaterEnNombreFrancais(nombreDeGroupements)} ${nombreDeGroupements > 1 ? 'groupements' : 'groupement'}`,
    },
    total: readModel.total,
  }
}

// Choix du territoire d'un hub dans le drawer « Créer un groupement » (#2464, RG10) : régions par nom, départements
// par code, libellés « 13 · Bouches-du-Rhône » comme les filtres de la maquette.
export function territoiresDUnHubPresenter(readModel: DepartementsParRegionReadModel): TerritoiresDUnHubViewModel {
  const regions = new Map(readModel.map(({ codeRegion, nomRegion }) => [codeRegion, nomRegion]))

  return {
    departements: readModel
      .map(({ codeDepartement, nomDepartement }) => ({
        label: `${codeDepartement} · ${nomDepartement}`,
        value: codeDepartement,
      }))
      .toSorted((premier, second) => premier.value.localeCompare(second.value)),
    regions: [...regions]
      .map(([value, label]) => ({ label, value }))
      .toSorted((premiere, seconde) => premiere.label.localeCompare(seconde.label, 'fr')),
  }
}

// Fiche d'un grand réseau, seul type de groupement à en avoir une (#2473, RG3).
export function groupementPresenter(readModel: GroupementReadModel): GroupementViewModel {
  return {
    nom: readModel.nom,
    structuresDetachees: readModel.structures
      .filter((structure) => structure.detacheLe !== null)
      .map(structurePresenter),
    structuresRattachees: readModel.structures
      .filter((structure) => structure.detacheLe === null)
      .map(structurePresenter),
    type: libellesType[readModel.type],
  }
}

function structurePresenter(structure: StructureDuReseauReadModel): StructureDuReseauViewModel {
  return {
    detacheeLe: structure.detacheLe === null ? '' : formaterEnDateFrancaise(structure.detacheLe),
    id: structure.id,
    lien: `/structure/${structure.id}`,
    localisation: [structure.commune, structure.departement === null ? null : `(${structure.departement})`]
      .filter((morceau) => morceau !== null && morceau !== '')
      .join(' '),
    nom: structure.nom,
    origine: structure.origine === 'import' ? 'Import' : 'Ajout manuel',
    siret: structure.siret ?? '-',
  }
}

// Maquette : le siège d'un grand réseau est suffixé « · Siège », la structure d'un hub ne l'est pas.
function structureDeRattachement(groupement: GroupementDeLaListeReadModel): StructureDeRattachementViewModel {
  if (groupement.structureDeRattachement === null) {
    return { identifiant: 'À compléter', nom: 'Non renseignée' }
  }
  const { nom, siret } = groupement.structureDeRattachement
  const nomAffiche = nom ?? 'Nom non renseigné'

  return {
    identifiant: siret === null ? 'SIRET non renseigné' : `SIRET ${siret}`,
    nom: groupement.type === 'grand_reseau' ? `${nomAffiche} · Siège` : nomAffiche,
  }
}

// Colonne « Périmètre » (#2473, RG1) : le territoire d'un hub, ses régions puis ses départements avec leur code,
// comme dans le drawer de création ; vide pour un grand réseau.
function perimetre(groupement: GroupementDeLaListeReadModel): string {
  if (groupement.type === 'grand_reseau') {
    return ''
  }
  const { departements, regions } = groupement.territoire

  return [...regions, ...departements.map(({ code, nom }) => `${code} · ${nom}`)].join(', ')
}

const libellesType: Readonly<Record<TypeGroupement, string>> = {
  grand_reseau: 'Grand réseau',
  hub: 'Hub',
}

export type GroupementsViewModel = Readonly<{
  afficherLaPagination: boolean
  groupements: ReadonlyArray<GroupementDeLaListeViewModel>
  synthese: Readonly<{
    grandsReseaux: string
    hubs: string
    surLeTotal: string
  }>
  total: number
}>

export type GroupementDeLaListeViewModel = Readonly<{
  id: number
  // Fiche du groupement ; null pour un hub, qui n'en a pas.
  lien: null | string
  nom: string
  nombreDeGestionnaires: string
  nombreDeStructures: string
  perimetre: string
  structureDeRattachement: StructureDeRattachementViewModel
  type: string
}>

export type GroupementViewModel = Readonly<{
  nom: string
  structuresDetachees: ReadonlyArray<StructureDuReseauViewModel>
  structuresRattachees: ReadonlyArray<StructureDuReseauViewModel>
  type: string
}>

export type StructureDuReseauViewModel = Readonly<{
  detacheeLe: string
  id: number
  lien: string
  localisation: string
  nom: string
  origine: string
  siret: string
}>

export type TerritoiresDUnHubViewModel = Readonly<{
  departements: ReadonlyArray<LabelValue>
  regions: ReadonlyArray<LabelValue>
}>

type StructureDeRattachementViewModel = Readonly<{
  identifiant: string
  nom: string
}>
