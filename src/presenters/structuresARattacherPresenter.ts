import { formaterSiret } from './shared/siret'
import {
  StructureARattacherReadModel,
  StructuresARattacherReadModel,
} from '@/use-cases/queries/RechercherLesStructuresARattacher'

const NON_RENSEIGNE = 'Non renseigné'
// Structure sans dénomination en base (donnée incomplète côté entrepôt) : jamais de ligne de nom vide
const NOM_NON_RENSEIGNE = 'Nom non renseigné'

// Recherche du drawer « Ajouter une structure au réseau » (#2442) : résultats (RG4 à RG6) et carte
// récapitulative de la structure sélectionnée (RG8).
export function structuresARattacherPresenter(readModel: StructuresARattacherReadModel): StructuresARattacherViewModel {
  return {
    annonce: annonce(readModel),
    structures: readModel.structures.map(structureARattacher),
  }
}

export type StructuresARattacherViewModel = Readonly<{
  // Nombre de structures trouvées, lu par la zone aria-live du champ ; invite à préciser au-delà de 10 (RG4).
  annonce: string
  structures: ReadonlyArray<StructureARattacherViewModel>
}>

export type StructureARattacherViewModel = Readonly<{
  adresse: string
  contactReferent: null | Readonly<{ email: string; nomEtFonction: string }>
  estSelectionnable: boolean
  id: number
  // Lien vers l'annuaire des entreprises pour un SIRET ; un RIDET n'y figure pas (RG8).
  identifiant: null | Readonly<{ libelle: string; lien: null | string }>
  localisation: string
  mention: null | string
  nom: string
  typologie: string
}>

function structureARattacher(structure: StructureARattacherReadModel): StructureARattacherViewModel {
  return {
    adresse:
      structure.adresse === null
        ? NON_RENSEIGNE
        : [structure.adresse.voie, structure.adresse.codePostal, structure.adresse.commune].filter(Boolean).join(' '),
    contactReferent:
      structure.contactReferent === null
        ? null
        : {
            email: structure.contactReferent.email,
            nomEtFonction: [
              `${structure.contactReferent.prenom} ${structure.contactReferent.nom}`.trim(),
              structure.contactReferent.fonction,
            ]
              .filter(Boolean)
              .join(', '),
          },
    estSelectionnable: structure.rattachement === 'libre',
    id: structure.id,
    identifiant: identifiant(structure),
    localisation: localisation(structure),
    mention: MENTIONS[structure.rattachement],
    nom: structure.nom.trim() === '' ? NOM_NON_RENSEIGNE : structure.nom,
    typologie: structure.typologie ?? NON_RENSEIGNE,
  }
}

const MENTIONS: Readonly<Record<StructureARattacherReadModel['rattachement'], null | string>> = {
  autreReseau: 'Déjà rattachée à un autre réseau',
  libre: null,
  monReseau: 'Déjà dans votre réseau',
}

function identifiant(structure: StructureARattacherReadModel): StructureARattacherViewModel['identifiant'] {
  if (structure.siret !== null) {
    return {
      libelle: structure.siret,
      lien: `https://annuaire-entreprises.data.gouv.fr/etablissement/${structure.siret}`,
    }
  }
  return structure.ridet === null ? null : { libelle: structure.ridet, lien: null }
}

// Ligne 2 d'un résultat : « Commune (n° département) · SIRET xxx xxx xxx xxxxx ».
function localisation(structure: StructureARattacherReadModel): string {
  const commune = structure.adresse === null ? null : `${structure.adresse.commune} (${structure.adresse.departement})`
  let numero: null | string = null
  if (structure.siret !== null) {
    numero = `SIRET ${formaterSiret(structure.siret)}`
  } else if (structure.ridet !== null) {
    numero = `RIDET ${structure.ridet}`
  }
  return [commune, numero].filter((partie) => partie !== null).join(' · ')
}

function annonce(readModel: StructuresARattacherReadModel): string {
  const nombre = readModel.structures.length
  if (readModel.aDAutresResultats) {
    return `Plus de ${nombre} structures trouvées : précisez votre recherche.`
  }
  if (nombre === 0) {
    return 'Aucune structure trouvée. Vérifiez le nom, le SIRET ou la commune.'
  }
  return nombre === 1 ? '1 structure trouvée' : `${nombre} structures trouvées`
}
