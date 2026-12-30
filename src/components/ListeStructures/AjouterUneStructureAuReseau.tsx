'use client'

import { ReactElement, RefObject, useContext, useState } from 'react'

import RechercheStructureARattacher from './RechercheStructureARattacher'
import { clientContext } from '../shared/ClientContext'
import DrawerTitle from '../shared/DrawerTitle/DrawerTitle'
import TitleIcon from '../shared/TitleIcon/TitleIcon'
import { StructureARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

// Contenu du drawer « Ajouter une structure au réseau » (#2442) : étape 1, recherche ; étape 2, carte récapitulative
// de la structure choisie et validation. Un refus du serveur (RG12) ou une panne (RG14) laisse le drawer ouvert,
// structure choisie, avec le message en alerte.
export default function AjouterUneStructureAuReseau({
  groupementId,
  labelId,
  onAjoutee,
  onFermer,
  refChamp,
}: Props): ReactElement {
  const { pathname, rattacherUneStructureAUnReseauAction, rechercherDesStructuresARattacherAction } =
    useContext(clientContext)
  const [selection, setSelection] = useState<null | StructureARattacherViewModel>(null)
  const [erreur, setErreur] = useState<null | string>(null)
  const [estEnCours, setEstEnCours] = useState(false)

  return (
    <>
      <DrawerTitle id={labelId}>
        <TitleIcon icon="building-line" />
        <br />
        Ajouter une structure au réseau
      </DrawerTitle>
      <p className="fr-text--sm fr-text-mention--grey">
        Recherchez une structure déjà inscrite sur Mon Inclusion Numérique, par son nom, son SIRET ou sa commune.
      </p>
      <RechercheStructureARattacher
        onEchap={onFermer}
        onSelectionner={(structure) => {
          setSelection(structure)
          setErreur(null)
        }}
        rechercher={async (recherche) => rechercherDesStructuresARattacherAction({ groupementId, recherche })}
        refChamp={refChamp}
        selection={selection}
      />
      {selection === null ? null : <Recapitulatif structure={selection} />}
      {erreur === null ? null : (
        <div className="fr-alert fr-alert--error fr-alert--sm fr-mb-3w" role="alert">
          <p>{erreur}</p>
        </div>
      )}
      <ul className="fr-btns-group">
        <li>
          <button
            className="fr-btn"
            disabled={selection === null || estEnCours}
            onClick={() => {
              void ajouter()
            }}
            type="button"
          >
            Ajouter au réseau
          </button>
        </li>
      </ul>
    </>
  )

  async function ajouter(): Promise<void> {
    if (selection === null) {
      return
    }
    setEstEnCours(true)
    setErreur(null)
    try {
      const messages = await rattacherUneStructureAUnReseauAction({
        groupementId,
        path: pathname,
        structureId: selection.id,
      })
      if (messages.includes('OK')) {
        onAjoutee(selection.nom)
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

function Recapitulatif({ structure }: Readonly<{ structure: StructureARattacherViewModel }>): ReactElement {
  const nonRenseigne = 'Non renseigné'

  return (
    // Le bouton « Ajouter au réseau » reste visible sans défiler (#2503) : la carte DSFR prend toute la hauteur de son
    // parent, la grille la ramène à celle de son contenu ; libellé et valeur partagent une ligne.
    <div className="fr-grid-row fr-mb-3w">
      <div className="fr-col-12">
        <div className="fr-card fr-card--no-arrow">
          <div className="fr-card__body">
            <div className="fr-card__content fr-py-2w">
              <dl className="fr-m-0">
                <div className="fr-grid-row fr-mb-1v">
                  <dt className="fr-col-12 fr-col-md-4 fr-text-mention--grey">Numéro SIRET/RIDET</dt>
                  <dd className="fr-col-12 fr-col-md-8 fr-m-0">{identifiant()}</dd>
                </div>
                <div className="fr-grid-row fr-mb-1v">
                  <dt className="fr-col-12 fr-col-md-4 fr-text-mention--grey">Typologie</dt>
                  <dd className="fr-col-12 fr-col-md-8 fr-m-0">{structure.typologie}</dd>
                </div>
                <div className="fr-grid-row fr-mb-1v">
                  <dt className="fr-col-12 fr-col-md-4 fr-text-mention--grey">Adresse</dt>
                  <dd className="fr-col-12 fr-col-md-8 fr-m-0">{structure.adresse}</dd>
                </div>
                <div className="fr-grid-row">
                  <dt className="fr-col-12 fr-col-md-4 fr-text-mention--grey">Contact référent</dt>
                  <dd className="fr-col-12 fr-col-md-8 fr-m-0">
                    {structure.contactReferent === null ? (
                      nonRenseigne
                    ) : (
                      <>
                        {structure.contactReferent.nomEtFonction}
                        <br />
                        {structure.contactReferent.email}
                      </>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  function identifiant(): ReactElement | string {
    if (structure.identifiant === null) {
      return nonRenseigne
    }
    if (structure.identifiant.lien === null) {
      return structure.identifiant.libelle
    }
    return (
      <a
        className="fr-link"
        href={structure.identifiant.lien}
        rel="noopener noreferrer"
        target="_blank"
        title={`${structure.identifiant.libelle} – nouvelle fenêtre`}
      >
        {structure.identifiant.libelle}
      </a>
    )
  }
}

type Props = Readonly<{
  groupementId: number
  labelId: string
  onAjoutee(nom: string): void
  onFermer(): void
  refChamp?: RefObject<HTMLInputElement | null>
}>
