import { formaterEnDateFrancaise } from './shared/date'
import { TypeGroupement } from '@/use-cases/commands/RattacherUneStructureAUnReseau'
import {
  GroupementReadModel,
  GroupementsReadModel,
  StructureDuReseauReadModel,
} from '@/use-cases/queries/RecupererLesGroupements'

export function groupementsPresenter(readModel: GroupementsReadModel): GroupementsViewModel {
  return readModel.map((groupement) => ({
    id: groupement.id,
    lien: `/groupements/${groupement.id}`,
    nom: groupement.nom,
    perimetre:
      groupement.type === 'grand_reseau'
        ? nombreDeStructures(groupement.nombreDeStructures)
        : territoire(groupement.territoire),
    type: libellesType[groupement.type],
  }))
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

function nombreDeStructures(nombre: number): string {
  return nombre > 1 ? `${nombre} structures rattachées` : `${nombre} structure rattachée`
}

function territoire(libelles: ReadonlyArray<string>): string {
  return libelles.length === 0 ? 'Territoire non renseigné' : libelles.join(', ')
}

const libellesType: Readonly<Record<TypeGroupement, string>> = {
  grand_reseau: 'Grand réseau',
  hub: 'Hub',
}

export type GroupementsViewModel = ReadonlyArray<
  Readonly<{
    id: number
    lien: string
    nom: string
    perimetre: string
    type: string
  }>
>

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
