import { formaterEnDateFrancaise } from './shared/date'
import { formaterEnNombreFrancais } from './shared/number'
import { TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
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
      lien: `/groupements/${groupement.id}`,
      nom: groupement.nom,
      nombreDeGestionnaires: formaterEnNombreFrancais(groupement.nombreDeGestionnaires),
      nombreDeStructures: formaterEnNombreFrancais(groupement.nombreDeStructures),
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

export function groupementPresenter(readModel: GroupementReadModel): GroupementViewModel {
  return {
    estReseau: readModel.type === 'grand_reseau',
    id: readModel.id,
    nom: readModel.nom,
    structuresDetachees: readModel.structures
      .filter((structure) => structure.detacheLe !== null)
      .map(structurePresenter),
    structuresRattachees: readModel.structures
      .filter((structure) => structure.detacheLe === null)
      .map(structurePresenter),
    territoire: territoire(readModel.territoire),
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

function territoire(libelles: ReadonlyArray<string>): string {
  return libelles.length === 0 ? 'Territoire non renseigné' : libelles.join(', ')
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
  lien: string
  nom: string
  nombreDeGestionnaires: string
  nombreDeStructures: string
  structureDeRattachement: StructureDeRattachementViewModel
  type: string
}>

export type GroupementViewModel = Readonly<{
  estReseau: boolean
  id: number
  nom: string
  structuresDetachees: ReadonlyArray<StructureDuReseauViewModel>
  structuresRattachees: ReadonlyArray<StructureDuReseauViewModel>
  territoire: string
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

type StructureDeRattachementViewModel = Readonly<{
  identifiant: string
  nom: string
}>
