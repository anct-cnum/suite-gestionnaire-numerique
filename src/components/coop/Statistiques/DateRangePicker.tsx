'use client'

import type { KeyboardEvent, ReactElement } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

import styles from './DateRangePicker.module.css'

const MOIS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const
const JOURS_ABREV = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const
const JOURS_ARIA = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const
const JOURS_COMPLETS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const

type DayCell = Readonly<{ date: Date; isOutside: boolean }>
type Mois = Readonly<{ annee: number; mois: number }>

function addMois(annee: number, mois: number, delta: number): Readonly<{ annee: number; mois: number }> {
  const date = new Date(annee, mois + delta, 1)
  return { annee: date.getFullYear(), mois: date.getMonth() }
}

function semainsDuMois(annee: number, mois: number): ReadonlyArray<ReadonlyArray<DayCell>> {
  const premier = new Date(annee, mois, 1)
  const dernier = new Date(annee, mois + 1, 0)
  const debutSemaine = (premier.getDay() + 6) % 7 // lundi = 0

  const semaines: Array<Array<DayCell>> = []
  let semaine: Array<DayCell> = []

  // Cellules de remplissage au début (jours du mois précédent)
  for (let index = 0; index < debutSemaine; index++) {
    semaine.push({ date: new Date(annee, mois, index - debutSemaine + 1), isOutside: true })
  }

  for (let jour = 1; jour <= dernier.getDate(); jour++) {
    semaine.push({ date: new Date(annee, mois, jour), isOutside: false })
    if (semaine.length === 7) {
      semaines.push(semaine)
      semaine = []
    }
  }

  if (semaine.length > 0) {
    let nextDay = 1
    while (semaine.length < 7) {
      semaine.push({ date: new Date(annee, mois + 1, nextDay++), isOutside: true })
    }
    semaines.push(semaine)
  }

  return semaines
}

function bornePeriode(estDebut: boolean, estFin: boolean): string {
  if (estDebut && estFin) return ', début et fin de la période'
  if (estDebut) return ', début de la période'
  if (estFin) return ', fin de la période'
  return ''
}

function memeJour(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function entreInclus(date: Date, debut: Date, fin: Date): boolean {
  return date >= debut && date <= fin
}

// Format local (pas toISOString, qui convertit en UTC et décale la date d'un jour).
function isoJour(date: Date): string {
  const annee = date.getFullYear()
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${annee}-${mois}-${jour}`
}

function debutDuJour(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function borner(date: Date, minDate: Date, maxDate: Date): Date {
  const jour = debutDuJour(date)
  if (jour < debutDuJour(minDate)) return debutDuJour(minDate)
  if (jour > maxDate) return debutDuJour(maxDate)
  return jour
}

function indexMois({ annee, mois }: Mois): number {
  return annee * 12 + mois
}

function moisDe(date: Date): Mois {
  return { annee: date.getFullYear(), mois: date.getMonth() }
}

function decalerMois(date: Date, delta: number): Date {
  const dernierJourCible = new Date(date.getFullYear(), date.getMonth() + delta + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth() + delta, Math.min(date.getDate(), dernierJourCible))
}

function premierJourSelectionnable({ annee, mois }: Mois, minDate: Date, maxDate: Date): Date | null {
  const dernier = new Date(annee, mois + 1, 0).getDate()
  for (let jour = 1; jour <= dernier; jour++) {
    const date = new Date(annee, mois, jour)
    if (date >= debutDuJour(minDate) && date <= maxDate) return date
  }
  return null
}

// Navigation clavier dans la grille (motif « date picker » WAI-ARIA).
function jourCible(jour: Date, touche: string, shift: boolean): Date | null {
  const indexSemaine = (jour.getDay() + 6) % 7 // lundi = 0
  const decalerJours = (delta: number): Date => new Date(jour.getFullYear(), jour.getMonth(), jour.getDate() + delta)
  switch (touche) {
    case 'ArrowLeft':
      return decalerJours(-1)
    case 'ArrowRight':
      return decalerJours(1)
    case 'ArrowUp':
      return decalerJours(-7)
    case 'ArrowDown':
      return decalerJours(7)
    case 'Home':
      return decalerJours(-indexSemaine)
    case 'End':
      return decalerJours(6 - indexSemaine)
    case 'PageUp':
      return decalerMois(jour, shift ? -12 : -1)
    case 'PageDown':
      return decalerMois(jour, shift ? 12 : 1)
    default:
      return null
  }
}

type CalendrierMoisProps = Readonly<{
  annee: number
  debut: Date | null
  fin: Date | null
  // Le premier mois affiché porte le départ de la période, le second sa fin.
  departOuFin: 'départ' | 'fin'
  jourTabulable: Date | null
  maxDate: Date
  minDate: Date
  mois: number
  onAnneeChange: (annee: number) => void
  onClick: (date: Date) => void
  onKeyDown: (date: Date, event: KeyboardEvent<HTMLButtonElement>) => void
  onMoisChange: (mois: number) => void
}>

function CalendrierMois({
  annee,
  debut,
  fin,
  departOuFin,
  jourTabulable,
  maxDate,
  minDate,
  mois,
  onAnneeChange,
  onClick,
  onKeyDown,
  onMoisChange,
}: CalendrierMoisProps): ReactElement {
  const semaines = semainsDuMois(annee, mois)
  const aujourdhui = new Date()

  const anneesOptions: Array<number> = []
  for (let ay = minDate.getFullYear(); ay <= maxDate.getFullYear(); ay++) {
    anneesOptions.push(ay)
  }

  // MIN (#2418, RGAA 10.12) : la grille des calendriers place chaque en-tête et chaque mois (voir le module CSS)
  const estLeDepart = departOuFin === 'départ'

  return (
    <div className={styles.calendrier}>
      <div className={estLeDepart ? styles.enteteDepart : styles.enteteFin}>
        <div className="fr-flex fr-flex-gap-1v fr-align-items-center">
          <select
            aria-label={`Choisir le mois de ${departOuFin} de la période`}
            className={styles.dropdown}
            onChange={(ev) => {
              onMoisChange(Number(ev.target.value))
            }}
            value={mois}
          >
            {MOIS_FR.map((label, index) => (
              <option
                disabled={
                  (annee === minDate.getFullYear() && index < minDate.getMonth()) ||
                  (annee === maxDate.getFullYear() && index > maxDate.getMonth())
                }
                key={label}
                value={index}
              >
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label={`Choisir l’année de ${departOuFin} de la période`}
            className={styles.dropdown}
            onChange={(ev) => {
              onAnneeChange(Number(ev.target.value))
            }}
            value={annee}
          >
            {anneesOptions.map((ay) => (
              <option key={ay} value={ay}>
                {ay}
              </option>
            ))}
          </select>
        </div>
      </div>

      <table
        aria-label={`${MOIS_FR[mois]} ${annee}`}
        aria-multiselectable="true"
        className={`rdp-month_grid ${estLeDepart ? styles.grilleDepart : styles.grilleFin}`}
        role="grid"
      >
        <thead>
          <tr className="fr-flex">
            {JOURS_ABREV.map((abrev, index) => (
              <th
                abbr={JOURS_COMPLETS[index]}
                aria-label={JOURS_ARIA[index]}
                className={`fr-flex fr-align-items-center fr-justify-content-center fr-text--bold fr-text--uppercase ${styles.weekday}`}
                key={JOURS_ARIA[index]}
                scope="col"
              >
                {abrev}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="fr-flex fr-direction-column">
          {semaines.map((semaine, si) => (
            <tr className="fr-flex" key={si}>
              {semaine.map(({ date: jour, isOutside }) => {
                const estAujourdhui = !isOutside && memeJour(jour, aujourdhui)
                const estDebut = !isOutside && debut !== null && memeJour(jour, debut)
                const estFin = !isOutside && fin !== null && memeJour(jour, fin)
                const estMilieu =
                  debut !== null && fin !== null && !estDebut && !estFin && entreInclus(jour, debut, fin)
                const estSelectionne = estDebut || estFin || estMilieu
                const estDesactive = !isOutside && (jour < minDate || jour > maxDate)

                const dayClasses = [
                  'fr-flex',
                  'fr-align-items-center',
                  'fr-justify-content-center',
                  styles.day,
                  estDebut ? styles.rangeStart : '',
                  estFin ? styles.rangeEnd : '',
                  estMilieu ? styles.rangeMiddle : '',
                  estAujourdhui ? styles.today : '',
                  isOutside ? styles.outside : '',
                ]
                  .filter(Boolean)
                  .join(' ')

                if (isOutside) {
                  return (
                    <td
                      className={dayClasses}
                      data-day={isoJour(jour)}
                      data-outside="true"
                      key={`outside-${isoJour(jour)}`}
                    />
                  )
                }

                const labelJour = jour.toLocaleDateString('fr-FR', {
                  day: 'numeric',
                  month: 'long',
                  weekday: 'long',
                  year: 'numeric',
                })

                return (
                  <td
                    aria-selected={estSelectionne}
                    className={dayClasses}
                    data-day={isoJour(jour)}
                    key={isoJour(jour)}
                  >
                    <button
                      aria-label={`${estAujourdhui ? "Aujourd'hui, " : ''}${labelJour}${estSelectionne ? ', sélectionné' : ''}${bornePeriode(estDebut, estFin)}`}
                      className={styles.dayButton}
                      disabled={estDesactive}
                      onClick={() => {
                        onClick(jour)
                      }}
                      onKeyDown={(event) => {
                        onKeyDown(jour, event)
                      }}
                      tabIndex={jourTabulable !== null && memeJour(jour, jourTabulable) ? 0 : -1}
                      type="button"
                    >
                      {jour.getDate()}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function DateRangePicker({
  debut,
  fin,
  maxDate,
  minDate,
  onChange,
  onValider,
  onEffacer,
}: Props): ReactElement {
  const today = new Date()
  const initial = debut ?? today
  const [moisGauche, setMoisGauche] = useState({ annee: initial.getFullYear(), mois: initial.getMonth() })
  // Un seul jour dans l'ordre de tabulation (tabindex mobile), déplacé aux flèches.
  const [jourActif, setJourActif] = useState(() => borner(initial, minDate, maxDate))
  const rootRef = useRef<HTMLDivElement>(null)
  // À l'ouverture puis à chaque déplacement, le focus est envoyé sur le jour tabulable. Le panneau défile
  // si besoin pour que le jour focalisé reste visible (panneau tronqué quand le bouton est bas dans la fenêtre).
  const focusAFaire = useRef(true)

  const moisDroite = addMois(moisGauche.annee, moisGauche.mois, 1)

  const jourActifVisible =
    indexMois(moisDe(jourActif)) === indexMois(moisGauche) || indexMois(moisDe(jourActif)) === indexMois(moisDroite)
  const jourTabulable = jourActifVisible
    ? jourActif
    : (premierJourSelectionnable(moisGauche, minDate, maxDate) ??
      premierJourSelectionnable(moisDroite, minDate, maxDate))

  useEffect(() => {
    if (!focusAFaire.current || jourTabulable === null) return
    focusAFaire.current = false
    rootRef.current?.querySelector<HTMLButtonElement>(`[data-day="${isoJour(jourTabulable)}"] button`)?.focus()
  })

  function naviguerAuClavier(jour: Date, event: KeyboardEvent<HTMLButtonElement>): void {
    const cible = jourCible(jour, event.key, event.shiftKey)
    if (cible === null) return
    event.preventDefault()
    const jourBorne = borner(cible, minDate, maxDate)
    if (indexMois(moisDe(jourBorne)) < indexMois(moisGauche)) {
      setMoisGauche(moisDe(jourBorne))
    } else if (indexMois(moisDe(jourBorne)) > indexMois(moisDroite)) {
      setMoisGauche(addMois(jourBorne.getFullYear(), jourBorne.getMonth(), -1))
    }
    setJourActif(jourBorne)
    focusAFaire.current = true
  }

  const peutReculer = moisGauche.annee > minDate.getFullYear() || moisGauche.mois > minDate.getMonth()
  const peutAvancer = moisDroite.annee < maxDate.getFullYear() || moisDroite.mois < maxDate.getMonth()

  const handleClick = useCallback(
    (date: Date) => {
      setJourActif(date)
      if (debut === null || fin !== null) {
        onChange({ debut: date, fin: null })
      } else if (memeJour(date, debut)) {
        onChange({ debut: null, fin: null })
      } else if (date > debut) {
        onChange({ debut, fin: date })
      } else {
        onChange({ debut: date, fin: debut })
      }
    },
    [debut, fin, onChange]
  )

  function allerAuDebut(): void {
    if (debut === null) return
    setMoisGauche({ annee: debut.getFullYear(), mois: debut.getMonth() })
  }

  function allerAlaFin(): void {
    if (fin === null) return
    const moisFin = addMois(fin.getFullYear(), fin.getMonth(), -1)
    setMoisGauche(moisFin)
  }

  return (
    <div className={`${styles.root} fr-position-relative`} ref={rootRef} data-mode="range" data-multiple-months="true">
      {/* MIN (#2418, RGAA 10.12) : flèches et calendriers dans une grille, au lieu de flèches superposées aux listes
          de mois et d'année : avec l'espacement du texte redéfini, les listes ne passent plus sous les flèches. En
          mobile, les flèches ont leur ligne et les deux mois s'empilent : le panneau ne déborde plus. L'ordre du DOM,
          donc de tabulation, ne change pas */}
      <div className={styles.calendriers}>
        <div className={`${styles.navigation} fr-text-label--blue-france`}>
          <div className={styles.navigationPrecedente}>
            <button
              aria-label="Aller au début de la sélection"
              disabled={debut === null}
              onClick={allerAuDebut}
              type="button"
            >
              <span aria-hidden className="ri-arrow-left-double-line ri-lg" />
            </button>
            <button
              aria-label="Mois précédent"
              disabled={!peutReculer}
              onClick={() => {
                setMoisGauche((prev) => addMois(prev.annee, prev.mois, -1))
              }}
              type="button"
            >
              <span aria-hidden className="ri-arrow-left-s-line ri-lg" />
            </button>
          </div>
          <div className={styles.navigationSuivante}>
            <button
              aria-label="Mois suivant"
              disabled={!peutAvancer}
              onClick={() => {
                setMoisGauche((prev) => addMois(prev.annee, prev.mois, 1))
              }}
              type="button"
            >
              <span aria-hidden className="ri-arrow-right-s-line ri-lg" />
            </button>
            <button
              aria-label="Aller à la fin de la sélection"
              disabled={fin === null}
              onClick={allerAlaFin}
              type="button"
            >
              <span aria-hidden className="ri-arrow-right-double-line ri-lg" />
            </button>
          </div>
        </div>

        <CalendrierMois
          annee={moisGauche.annee}
          debut={debut}
          fin={fin}
          departOuFin="départ"
          jourTabulable={jourTabulable}
          maxDate={maxDate}
          minDate={minDate}
          mois={moisGauche.mois}
          onAnneeChange={(annee) => {
            setMoisGauche((prev) => ({ ...prev, annee }))
          }}
          onClick={handleClick}
          onKeyDown={naviguerAuClavier}
          onMoisChange={(mois) => {
            setMoisGauche((prev) => ({ ...prev, mois }))
          }}
        />

        <CalendrierMois
          annee={moisDroite.annee}
          debut={debut}
          fin={fin}
          departOuFin="fin"
          jourTabulable={jourTabulable}
          maxDate={maxDate}
          minDate={minDate}
          mois={moisDroite.mois}
          onAnneeChange={(annee) => {
            setMoisGauche(addMois(annee, moisDroite.mois, -1))
          }}
          onClick={handleClick}
          onKeyDown={naviguerAuClavier}
          onMoisChange={(mois) => {
            setMoisGauche(addMois(moisDroite.annee, mois, -1))
          }}
        />
      </div>

      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          onValider()
        }}
      >
        <hr className="fr-separator-1px fr-my-6v fr-mx-n4v fr-mx-md-n8v" />
        <div className="fr-flex fr-flex-gap-4v fr-align-items-center fr-justify-content-end">
          <button
            aria-label="Effacer la période sélectionnée"
            className="fr-btn fr-btn--secondary"
            onClick={onEffacer}
            type="button"
          >
            Effacer
          </button>
          <button
            aria-label="Valider la période sélectionnée"
            className="fr-btn"
            disabled={debut === null || fin === null}
            type="submit"
          >
            Valider
          </button>
        </div>
      </form>
    </div>
  )
}

type Props = Readonly<{
  debut: Date | null
  fin: Date | null
  maxDate: Date
  minDate: Date
  onChange: (range: Readonly<{ debut: Date | null; fin: Date | null }>) => void
  onEffacer: () => void
  onValider: () => void
}>
