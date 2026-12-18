'use client'

import { KeyboardEvent, ReactElement, RefObject, useEffect, useId, useRef, useState } from 'react'

import styles from './RechercheStructureARattacher.module.css'
import { StructureARattacherViewModel, StructuresARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

const LONGUEUR_MINIMALE = 3
const DELAI_DE_SAISIE_EN_MILLISECONDES = 300

// Champ de recherche d'une structure à ajouter au réseau (#2442) : motif combobox ARIA (liste de suggestions,
// option active portée par aria-activedescendant), le focus reste dans le champ. La recherche part pendant la
// saisie, à partir de 3 caractères ; la loupe et Entrée la relancent (RG3). Entrée choisit l'option active.
// Aussi utilisé pour la structure de rattachement d'un groupement à créer (#2464, RG9), avec son libellé.
export default function RechercheStructureARattacher({
  indication = 'Nom, SIRET ou commune',
  libelle = 'Structure',
  onEchap,
  onSelectionner,
  rechercher,
  refChamp,
  selection,
}: Props): ReactElement {
  const idChamp = useId()
  const idLibelle = `${idChamp}-libelle`
  const idIndication = `${idChamp}-indication`
  const idListe = `${idChamp}-liste`
  const [saisie, setSaisie] = useState('')
  const [resultat, setResultat] = useState<null | StructuresARattacherViewModel>(null)
  const [indexActif, setIndexActif] = useState(-1)
  const [annonce, setAnnonce] = useState('')
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined)
  const numeroDeRecherche = useRef(0)
  const champ = useRef<HTMLInputElement>(null)

  useEffect(
    () => () => {
      clearTimeout(minuteur.current)
    },
    []
  )

  const structures = resultat?.structures ?? []
  const estOuverte = selection === null && structures.length > 0
  const optionActive = estOuverte && indexActif >= 0 ? structures[indexActif] : undefined

  return (
    <div className="fr-input-group">
      <label className="fr-label" htmlFor={idChamp} id={idLibelle}>
        {libelle}
      </label>
      <p className="fr-hint-text fr-mb-1w" id={idIndication}>
        {indication}
      </p>
      <div className="fr-search-bar">
        <div className={styles.champ}>
          <input
            aria-activedescendant={optionActive === undefined ? undefined : idOption(optionActive)}
            aria-autocomplete="list"
            aria-controls={idListe}
            aria-describedby={idIndication}
            aria-expanded={estOuverte}
            autoComplete="off"
            className={`fr-input ${selection === null ? '' : styles.champAvecEffacement}`}
            id={idChamp}
            onChange={(event) => {
              saisir(event.target.value)
            }}
            onKeyDown={naviguer}
            ref={(element) => {
              champ.current = element
              if (refChamp !== undefined) {
                refChamp.current = element
              }
            }}
            role="combobox"
            type="text"
            value={saisie}
          />
          {selection === null ? null : (
            <button
              aria-label="Effacer la structure sélectionnée"
              className={styles.boutonEffacer}
              onClick={effacer}
              title="Effacer la structure sélectionnée"
              type="button"
            >
              <span aria-hidden="true" className="fr-icon-close-circle-fill fr-icon--sm" />
            </button>
          )}
        </div>
        <button
          className="fr-btn"
          onClick={() => {
            void lancerLaRecherche(saisie)
          }}
          title="Rechercher"
          type="button"
        >
          Rechercher
        </button>
      </div>
      <p aria-live="polite" className="fr-sr-only">
        {annonce}
      </p>
      {selection === null && resultat !== null && structures.length === 0 ? (
        <p className={`fr-text--sm fr-mt-1w fr-mb-0 ${styles.pied}`}>{resultat.annonce}</p>
      ) : null}
      {estOuverte ? (
        <div className={`fr-mt-1v ${styles.resultats}`}>
          <ul aria-labelledby={idLibelle} className="fr-m-0 fr-p-0" id={idListe} role="listbox">
            {structures.map((structure, index) => (
              <li
                aria-disabled={structure.estSelectionnable ? undefined : true}
                aria-selected={index === indexActif}
                className={`fr-py-3v fr-px-2w ${styles.option}`}
                id={idOption(structure)}
                key={structure.id}
                onMouseDown={(event) => {
                  // Le focus reste dans le champ (motif combobox)
                  event.preventDefault()
                  choisir(structure)
                }}
                role="option"
                tabIndex={-1}
              >
                <p className="fr-mb-0">{structure.nom}</p>
                <p className="fr-text--xs fr-text-mention--grey fr-mb-0">{structure.localisation}</p>
                {structure.mention === null ? null : (
                  <p className="fr-badge fr-badge--sm fr-badge--no-icon fr-mt-1v">{structure.mention}</p>
                )}
              </li>
            ))}
          </ul>
          {structures.length < 10 || resultat === null ? null : (
            <p className={`fr-text--xs fr-mb-0 fr-py-2v fr-px-2w ${styles.pied}`}>{resultat.annonce}</p>
          )}
        </div>
      ) : null}
    </div>
  )

  function idOption(structure: StructureARattacherViewModel): string {
    return `${idListe}-${structure.id}`
  }

  function saisir(valeur: string): void {
    setSaisie(valeur)
    // Le texte ne correspond plus à la structure choisie : retour à l'étape de recherche
    if (selection !== null) {
      onSelectionner(null)
    }
    clearTimeout(minuteur.current)
    if (valeur.trim().length < LONGUEUR_MINIMALE) {
      oublierLaRecherche()
      return
    }
    minuteur.current = setTimeout(() => {
      void lancerLaRecherche(valeur)
    }, DELAI_DE_SAISIE_EN_MILLISECONDES)
  }

  function oublierLaRecherche(): void {
    numeroDeRecherche.current += 1
    setResultat(null)
    setIndexActif(-1)
    setAnnonce('')
  }

  async function lancerLaRecherche(valeur: string): Promise<void> {
    clearTimeout(minuteur.current)
    if (valeur.trim().length < LONGUEUR_MINIMALE) {
      oublierLaRecherche()
      return
    }
    numeroDeRecherche.current += 1
    const recherche = numeroDeRecherche.current
    const trouvees = await rechercher(valeur)
    // Une saisie plus récente a relancé la recherche : ce résultat est périmé
    if (recherche !== numeroDeRecherche.current) {
      return
    }
    setResultat(trouvees)
    setIndexActif(-1)
    setAnnonce(trouvees.annonce)
  }

  function naviguer(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (structures.length === 0) {
        return
      }
      const pas = event.key === 'ArrowDown' ? 1 : -1
      setIndexActif((index) => (index + pas + structures.length) % structures.length)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      if (optionActive === undefined) {
        void lancerLaRecherche(saisie)
      } else {
        choisir(optionActive)
      }
      return
    }
    // Le DSFR ignore Échap quand le focus est dans un champ : la liste ouverte se ferme d'abord, puis le drawer
    if (event.key === 'Escape') {
      event.preventDefault()
      if (estOuverte) {
        oublierLaRecherche()
      } else {
        onEchap()
      }
    }
  }

  function choisir(structure: StructureARattacherViewModel): void {
    if (!structure.estSelectionnable) {
      return
    }
    clearTimeout(minuteur.current)
    setSaisie(structure.nom)
    setIndexActif(-1)
    setAnnonce('')
    onSelectionner(structure)
  }

  function effacer(): void {
    clearTimeout(minuteur.current)
    setSaisie('')
    oublierLaRecherche()
    onSelectionner(null)
    champ.current?.focus()
  }
}

type Props = Readonly<{
  indication?: string
  libelle?: string
  onEchap(): void
  onSelectionner(structure: null | StructureARattacherViewModel): void
  rechercher(terme: string): Promise<StructuresARattacherViewModel>
  refChamp?: RefObject<HTMLInputElement | null>
  selection: null | StructureARattacherViewModel
}>
