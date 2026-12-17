'use client'

import { ReactElement, useContext, useEffect, useId, useRef, useState } from 'react'

import { clientContext } from '../shared/ClientContext'
import Modal from '../shared/Modal/Modal'
import ModalTitle from '../shared/ModalTitle/ModalTitle'

// Confirmation du retrait d'une structure du réseau (#2444) : aucun retrait sans validation (RG2). Le focus va sur
// « Annuler », l'action la moins risquée. Une panne laisse la modale ouverte avec un message (RG12) ; un refus du
// serveur (structure déjà détachée, RG10) est rendu à la liste, qui se rafraîchit.
export default function DetacherUneStructureDuReseau({
  fermer,
  groupementId,
  id,
  isOpen,
  onTermine,
  structure,
}: Props): ReactElement {
  const { detacherUneStructureDUnReseauAction, pathname } = useContext(clientContext)
  const labelId = useId()
  const descriptionId = useId()
  const boutonAnnuler = useRef<HTMLButtonElement>(null)
  const [erreur, setErreur] = useState<null | string>(null)
  const [estEnCours, setEstEnCours] = useState(false)
  const [structureAffichee, setStructureAffichee] = useState(structure)

  // Une autre structure à détacher : le message d'une tentative précédente ne la concerne pas
  if (structure !== structureAffichee) {
    setStructureAffichee(structure)
    setErreur(null)
  }

  // Après la modale, qui donne d'abord le focus au premier élément focalisable (le bouton Fermer). Contour forcé :
  // ouverte à la souris, le navigateur n'en montrerait aucun et Tab partirait de « Annuler » sans qu'on le voie.
  useEffect(() => {
    if (isOpen) {
      boutonAnnuler.current?.focus({ focusVisible: true })
    }
  }, [isOpen])

  return (
    <Modal
      close={annuler}
      descriptionId={descriptionId}
      id={id}
      intituleFermeture="Fermer la fenêtre de confirmation"
      isOpen={isOpen}
      labelId={labelId}
    >
      <div className="fr-modal__content">
        <ModalTitle id={labelId}>Détacher cette structure de votre réseau ?</ModalTitle>
        <p id={descriptionId}>
          {structure?.nom} sera retirée de votre groupement. Ses lieux, aidants et médiateurs, postes de conseiller
          numérique et statistiques ne seront plus visibles dans votre espace. Vous pourrez la rajouter plus tard depuis
          le bouton « Ajouter une structure ».
        </p>
        {erreur === null ? null : (
          <div className="fr-alert fr-alert--error fr-alert--sm" role="alert">
            <p>{erreur}</p>
          </div>
        )}
      </div>
      <div className="fr-modal__footer">
        {/* Ordre du DOM = ordre à l'écran (« Annuler » à gauche), pour la tabulation */}
        <ul className="fr-btns-group fr-btns-group--right fr-btns-group--inline-lg">
          <li>
            <button className="fr-btn fr-btn--secondary" onClick={annuler} ref={boutonAnnuler} type="button">
              Annuler
            </button>
          </li>
          <li>
            <button
              className="fr-btn"
              disabled={estEnCours}
              onClick={() => {
                void detacher()
              }}
              type="button"
            >
              Détacher la structure
            </button>
          </li>
        </ul>
      </div>
    </Modal>
  )

  function annuler(): void {
    setErreur(null)
    fermer()
  }

  async function detacher(): Promise<void> {
    if (structure === null) {
      return
    }
    setEstEnCours(true)
    setErreur(null)
    try {
      const messages = await detacherUneStructureDUnReseauAction({
        groupementId,
        path: pathname,
        structureId: structure.id,
      })
      onTermine(messages.includes('OK') ? { statut: 'detachee' } : { message: messages.join(' · '), statut: 'refusee' })
    } catch {
      // Panne technique, déjà remontée à Sentry côté serveur (onRequestError) : rien n'a été modifié
      setErreur('Une erreur est survenue, veuillez réessayer.')
    } finally {
      setEstEnCours(false)
    }
  }
}

export type IssueDuDetachement = Readonly<{ message: string; statut: 'refusee' }> | Readonly<{ statut: 'detachee' }>

type Props = Readonly<{
  fermer(): void
  groupementId: number
  id: string
  isOpen: boolean
  onTermine(issue: IssueDuDetachement): void
  structure: null | Readonly<{ id: number; nom: string }>
}>
