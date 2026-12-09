'use client'

import { ReactElement, ReactNode, useEffect, useRef } from 'react'

// Légende (caption) d'un tableau DSFR qui reste au-dessus du tableau quand le texte grandit (RGAA 10.4, 10.12).
// Le JS du DSFR sort la légende du flux (position absolue) et lui réserve sa hauteur au-dessus du tableau, mesurée
// au chargement et au redimensionnement de la fenêtre. Agrandir le texte seul (zoom texte à 200 %) ou redéfinir
// l'espacement ne redimensionne pas la fenêtre : la hauteur réservée restait trop petite et la légende passait sous
// le tableau. On demande donc au DSFR de remesurer la légende dès que sa taille change.
export default function LegendeDeTableau({ children }: Props): ReactElement {
  const legendeRef = useRef<HTMLTableCaptionElement>(null)

  useEffect(() => {
    const legende = legendeRef.current
    if (legende === null || typeof ResizeObserver === 'undefined') {
      return undefined
    }
    const observateur = new ResizeObserver(() => {
      remesurerAvecLeDsfr(legende)
    })
    observateur.observe(legende)
    return () => {
      observateur.disconnect()
    }
  }, [])

  return <caption ref={legendeRef}>{children}</caption>
}

type Props = Readonly<{
  children: ReactNode
}>

function remesurerAvecLeDsfr(legende: HTMLTableCaptionElement): void {
  legendeConnueDuDsfr(legende)?.tableCaption?.resize()
}

// Le DSFR ne connaît la légende qu'une fois démarré : avant, il ne renvoie rien, et il la mesurera lui-même au démarrage.
function legendeConnueDuDsfr(legende: HTMLTableCaptionElement): null | ReturnType<Window['dsfr']> {
  return typeof window.dsfr === 'function' ? window.dsfr(legende) : null
}
