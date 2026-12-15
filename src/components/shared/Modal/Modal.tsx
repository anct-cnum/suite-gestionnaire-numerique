import { PropsWithChildren, ReactElement, useCallback, useEffect, useRef } from 'react'

import { useDialogAccessibility } from '@/components/shared/useDialogAccessibility'

export default function Modal({
  children,
  close,
  concealingBackdrop = true,
  descriptionId,
  id,
  intituleFermeture,
  isOpen,
  labelId,
  titre,
}: Props): ReactElement {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const stableClose = useCallback(close, [close])

  useDialogAccessibility(isOpen, stableClose, dialogRef)

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('fr-modal-opened')
    } else {
      document.body.classList.remove('fr-modal-opened')
    }

    return (): void => {
      document.body.classList.remove('fr-modal-opened')
    }
  }, [isOpen])

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={labelId}
      aria-modal="true"
      className={`fr-modal ${isOpen ? 'fr-modal--opened' : ''}`}
      data-fr-concealing-backdrop={concealingBackdrop}
      id={id}
      open={isOpen}
      ref={dialogRef}
    >
      <div className="fr-container fr-container--fluid fr-container-md">
        <div className="fr-grid-row fr-grid-row--center">
          <div className="fr-col-12 fr-col-md-8 fr-col-lg-6">
            <div className="fr-modal__body">
              <div
                className="fr-modal__header"
                style={{ backgroundColor: 'var(--background-lifted-grey)', position: 'sticky', top: 0, zIndex: 1 }}
              >
                {titre === undefined ? null : (
                  <h1 className="fr-modal__title fr-mb-0" id={labelId}>
                    {titre}
                  </h1>
                )}
                <button
                  aria-controls={id}
                  aria-label={intituleFermeture}
                  className="fr-btn--close fr-btn"
                  onClick={close}
                  title={intituleFermeture ?? 'Fermer'}
                  type="button"
                >
                  Fermer
                </button>
              </div>
              {children}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}

type Props = PropsWithChildren<
  Readonly<{
    close(): void
    concealingBackdrop?: boolean
    // Texte de la modale lu après son titre (aria-describedby)
    descriptionId?: string
    id: string
    // Intitulé accessible du bouton Fermer, quand « Fermer » seul ne dit pas ce qui est fermé
    intituleFermeture?: string
    isOpen: boolean
    labelId: string
    titre?: string
  }>
>
