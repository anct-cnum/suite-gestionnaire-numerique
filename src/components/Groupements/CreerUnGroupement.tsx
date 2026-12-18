'use client'

import { ReactElement, SyntheticEvent, useContext, useId, useState } from 'react'

import RechercheStructureARattacher from '../ListeStructures/RechercheStructureARattacher'
import { clientContext } from '../shared/ClientContext'
import DrawerTitle from '../shared/DrawerTitle/DrawerTitle'
import Radio from '../shared/Radio/Radio'
import SelectMulti from '../shared/Select/SelectMulti'
import TitleIcon from '../shared/TitleIcon/TitleIcon'
import { TerritoiresDUnHubViewModel } from '@/presenters/groupementsPresenter'
import { LabelValue } from '@/presenters/shared/labels'
import { StructureARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

// Contenu du drawer « Créer un groupement » (#2464, lot 2) : nom (RG7), type (RG8), territoire d'un hub (RG10) et
// structure de rattachement facultative (RG9). Le bouton reste désactivé tant que le formulaire n'est pas complet
// (RG11). Un refus du serveur (nom déjà pris) ou une panne laisse le drawer ouvert, saisie conservée.
export default function CreerUnGroupement({ labelId, onCree, onFermer, territoires }: Props): ReactElement {
  const { creerUnGroupementAction, rechercherUneStructureDeRattachementAction } = useContext(clientContext)
  const id = useId()
  const [nom, setNom] = useState('')
  const [type, setType] = useState<TypeGroupement>('grand_reseau')
  const [regions, setRegions] = useState<ReadonlyArray<string>>([])
  const [departements, setDepartements] = useState<ReadonlyArray<string>>([])
  const [structure, setStructure] = useState<null | StructureARattacherViewModel>(null)
  const [erreur, setErreur] = useState<null | string>(null)
  const [estEnCours, setEstEnCours] = useState(false)

  const estHub = type === 'hub'
  const estComplet = nom.trim() !== '' && (!estHub || regions.length + departements.length > 0)

  return (
    <form onSubmit={creer}>
      <DrawerTitle id={labelId}>
        <TitleIcon icon="community-line" />
        <br />
        Créer un groupement
      </DrawerTitle>
      <p className="fr-text--sm fr-text-mention--grey">
        Un groupement réunit des structures déjà inscrites sur Mon Inclusion Numérique. Ses gestionnaires voient les
        données de toutes ses structures.
      </p>

      <div className="fr-input-group">
        <label className="fr-label" htmlFor={`${id}-nom`}>
          Nom du groupement
          <span className="fr-hint-text">
            Nom affiché aux gestionnaires et dans les listes. Exemple : Chambres d’agriculture
          </span>
        </label>
        <input
          className="fr-input"
          id={`${id}-nom`}
          onChange={(event) => {
            setNom(event.target.value)
          }}
          required={true}
          type="text"
          value={nom}
        />
      </div>

      <fieldset aria-labelledby={`${id}-type-legende`} className="fr-fieldset">
        <legend className="fr-fieldset__legend--regular fr-fieldset__legend" id={`${id}-type-legende`}>
          Type de groupement
          <span className="fr-hint-text">Le type détermine l’espace proposé aux gestionnaires.</span>
        </legend>
        {types.map((option) => (
          <Radio
            id={`${id}-${option.value}`}
            isChecked={type === option.value}
            key={option.value}
            nomGroupe={`${id}-type`}
            onChange={() => {
              setType(option.value)
            }}
          >
            {option.libelle}
            <span className="fr-hint-text">{option.indication}</span>
          </Radio>
        ))}
      </fieldset>

      {estHub ? (
        <fieldset aria-labelledby={`${id}-territoire-legende`} className="fr-fieldset">
          <legend className="fr-fieldset__legend--regular fr-fieldset__legend" id={`${id}-territoire-legende`}>
            Territoire du hub
            <span className="fr-hint-text">
              Au moins une région ou un département, éventuellement d’une autre région.
            </span>
          </legend>
          <div className="fr-fieldset__element">
            <SelectMulti
              id={`${id}-regions`}
              onChange={(selection) => {
                setRegions(selection.map(({ value }) => value))
              }}
              options={selectionnees(territoires.regions, regions)}
              placeholder="Choisir une ou plusieurs régions"
            >
              Régions
            </SelectMulti>
          </div>
          <div className="fr-fieldset__element">
            <SelectMulti
              id={`${id}-departements`}
              onChange={(selection) => {
                setDepartements(selection.map(({ value }) => value))
              }}
              options={selectionnees(territoires.departements, departements)}
              placeholder="Choisir un ou plusieurs départements"
            >
              Départements
            </SelectMulti>
          </div>
        </fieldset>
      ) : null}

      <RechercheStructureARattacher
        indication="Siège ou structure mère. Recherche par nom, SIRET ou commune"
        libelle="Structure de rattachement (facultatif)"
        onEchap={onFermer}
        onSelectionner={setStructure}
        rechercher={async (recherche) => rechercherUneStructureDeRattachementAction({ recherche })}
        selection={structure}
      />

      {erreur === null ? null : (
        <div className="fr-alert fr-alert--error fr-alert--sm fr-mb-3w" role="alert">
          <p>{erreur}</p>
        </div>
      )}
      <ul className="fr-btns-group">
        <li>
          <button className="fr-btn" disabled={!estComplet || estEnCours} type="submit">
            Créer le groupement
          </button>
        </li>
      </ul>
    </form>
  )

  async function creer(event: SyntheticEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setEstEnCours(true)
    setErreur(null)
    try {
      const messages = await creerUnGroupementAction({
        nom: nom.trim(),
        structureDeRattachementId: structure?.id ?? null,
        // Le territoire saisi avant de revenir à « Grand réseau » n'est pas envoyé (RG10 bis)
        territoire: estHub ? { departements, regions } : { departements: [], regions: [] },
        type,
      })
      if (messages.includes('OK')) {
        onCree(nom.trim())
      } else {
        setErreur(messages.join(' · '))
      }
    } catch {
      // Panne technique, déjà remontée à Sentry côté serveur (onRequestError)
      setErreur('Une erreur est survenue, veuillez réessayer.')
    } finally {
      setEstEnCours(false)
    }
  }
}

// La liste se remonte quand on revient à « Hub » : elle reprend le territoire déjà choisi.
function selectionnees(options: ReadonlyArray<LabelValue>, valeurs: ReadonlyArray<string>): ReadonlyArray<LabelValue> {
  return options.map((option) => ({ ...option, isSelected: valeurs.includes(option.value) }))
}

const types: ReadonlyArray<Readonly<{ indication: string; libelle: string; value: TypeGroupement }>> = [
  { indication: 'Réseau national de structures, par exemple La Poste', libelle: 'Grand réseau', value: 'grand_reseau' },
  { indication: 'Réseau d’animation régional ou départemental', libelle: 'Hub', value: 'hub' },
]

type TypeGroupement = 'grand_reseau' | 'hub'

type Props = Readonly<{
  labelId: string
  onCree(nom: string): void
  onFermer(): void
  territoires: TerritoiresDUnHubViewModel
}>
