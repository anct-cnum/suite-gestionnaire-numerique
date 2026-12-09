'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { CSSProperties, KeyboardEvent, ReactElement, useCallback, useEffect, useRef, useState } from 'react'

import { DATE_DEBUT_DISPOSITIF } from '@/shared/dispositif'
import DateRangePicker from './DateRangePicker'
import styles from './SelecteurRangeDates.module.css'

export default function SelecteurRangeDates({ dateFin, dateDebut }: Props): ReactElement {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>({})

  const isFilled = dateDebut !== DATE_DEBUT_DISPOSITIF || dateFin !== new Date().toISOString().slice(0, 10)

  const [isOpen, setIsOpen] = useState(false)
  const [debut, setDebut] = useState<Date | null>(isFilled ? parseDateISO(dateDebut) : null)
  const [fin, setFin] = useState<Date | null>(isFilled ? parseDateISO(dateFin) : null)

  useEffect(() => {
    setDebut(isFilled ? parseDateISO(dateDebut) : null)
    setFin(isFilled ? parseDateISO(dateFin) : null)
  }, [dateDebut, dateFin, isFilled])

  const calculerPosition = useCallback(() => {
    if (buttonRef.current === null) return
    const rect = buttonRef.current.getBoundingClientRect()
    const top = rect.bottom + 8
    const spaceRight = window.innerWidth - rect.left - 8
    const spaceLeft = rect.right - 8
    const maxHeight = `${window.innerHeight - top - 8}px`
    if (spaceRight >= spaceLeft) {
      setPopoverStyle({ left: rect.left, maxHeight, maxWidth: `${spaceRight}px`, top })
    } else {
      setPopoverStyle({ maxHeight, maxWidth: `${spaceLeft}px`, right: window.innerWidth - rect.right, top })
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    window.addEventListener('resize', calculerPosition)
    window.addEventListener('scroll', calculerPosition, true)
    return () => {
      window.removeEventListener('resize', calculerPosition)
      window.removeEventListener('scroll', calculerPosition, true)
    }
  }, [calculerPosition, isOpen])

  // Ferme le panneau et rend le focus au bouton « Période ».
  const fermer = useCallback(() => {
    setIsOpen(false)
    buttonRef.current?.focus()
  }, [])

  const appliquer = useCallback(
    (selectedDebut: Date | null, selectedFin: Date | null) => {
      const params = new URLSearchParams(searchParams.toString())

      if (selectedDebut !== null) {
        params.set('du', formaterDateISO(selectedDebut))
      } else {
        params.delete('du')
      }

      if (selectedFin !== null) {
        params.set('au', formaterDateISO(selectedFin))
      } else {
        params.delete('au')
      }

      const queryString = params.toString()
      router.push(queryString ? `${pathname}?${queryString}` : pathname)
      fermer()
    },
    [fermer, pathname, router, searchParams]
  )

  const valider = useCallback(() => {
    appliquer(debut, fin)
  }, [appliquer, debut, fin])

  const effacer = useCallback(() => {
    setDebut(null)
    setFin(null)
    appliquer(null, null)
  }, [appliquer])

  const periodeAffichee =
    debut !== null && fin !== null ? `${formaterDateCourte(debut)} - ${formaterDateCourte(fin)}` : null

  return (
    <div
      className={styles.container}
      onKeyDown={(event) => {
        if (isOpen && event.key === 'Escape') {
          event.stopPropagation()
          fermer()
        }
      }}
    >
      <button
        ref={buttonRef}
        aria-label={
          periodeAffichee === null
            ? 'Période des données à afficher'
            : `Période des données à afficher, ${periodeAffichee}`
        }
        className={`fr-btn ${isFilled ? 'fr-btn--secondary' : 'fr-btn--tertiary'} fr-border-radius--4 ${isFilled ? styles.filled : ''} ${isOpen ? styles.open : ''}`}
        onClick={() => {
          if (!isOpen) {
            calculerPosition()
          }
          setIsOpen(!isOpen)
        }}
        type="button"
      >
        {periodeAffichee ?? 'Période'}
        <span
          aria-hidden
          className={`fr-ml-1v fr-icon--sm ${isOpen ? 'fr-icon-arrow-up-s-line' : 'fr-icon-arrow-down-s-line'}`}
        />
      </button>

      {isOpen ? (
        <>
          <div
            aria-hidden
            className={styles.backdrop}
            onMouseDown={() => {
              setIsOpen(false)
            }}
          />
          <div
            aria-label="Choisir une période"
            aria-modal="true"
            // MIN (#2418, RGAA 10.12) : marge intérieure réduite en mobile pour qu'un mois tienne à 320 px
            className={`${styles.popover} fr-p-4v fr-p-md-8v`}
            onKeyDown={garderLeFocusDansLaFenetre}
            role="dialog"
            style={popoverStyle}
          >
            <DateRangePicker
              debut={debut}
              fin={fin}
              maxDate={new Date()}
              minDate={parseDateISO(DATE_DEBUT_DISPOSITIF)}
              onChange={({ debut: d, fin: f }) => {
                setDebut(d)
                setFin(f)
              }}
              onEffacer={effacer}
              onValider={valider}
            />
          </div>
        </>
      ) : null}
    </div>
  )
}

// Fenêtre modale (RGAA 7.1) : Tab et Maj+Tab bouclent sur les éléments focalisables de la fenêtre.
function garderLeFocusDansLaFenetre(event: KeyboardEvent<HTMLDivElement>): void {
  if (event.key !== 'Tab') return
  const focalisables = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button, select')).filter(
    (element) => !element.matches(':disabled') && element.tabIndex >= 0
  )
  if (focalisables.length === 0) return
  const premier = focalisables[0]
  const dernier = focalisables[focalisables.length - 1]
  if (event.shiftKey && event.target === premier) {
    event.preventDefault()
    dernier.focus()
  } else if (!event.shiftKey && event.target === dernier) {
    event.preventDefault()
    premier.focus()
  }
}

type Props = Readonly<{
  dateDebut: string
  dateFin: string
}>

function formaterDateCourte(date: Date): string {
  const jour = String(date.getDate()).padStart(2, '0')
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const annee = String(date.getFullYear()).slice(2)
  return `${jour}/${mois}/${annee}`
}

// Format local (pas toISOString, qui convertit en UTC et peut faire glisser la date d'un jour).
function formaterDateISO(date: Date): string {
  const annee = date.getFullYear()
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${annee}-${mois}-${jour}`
}

// Parse en heure locale (pas new Date(iso), qui interprète la chaîne en UTC).
function parseDateISO(iso: string): Date {
  const [annee, mois, jour] = iso.split('-').map(Number)
  return new Date(annee, mois - 1, jour)
}
