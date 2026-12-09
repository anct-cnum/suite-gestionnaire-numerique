'use client'
import { useRouter } from 'next/navigation'
import { ReactElement, useCallback, useEffect, useRef, useState } from 'react'

import CarteFranceAvecInsets from '@/components/shared/Carte/CarteFranceAvecInsets'
import { transformerDonneesCarteFranceVitrine } from '@/presenters/tableauDeBord/indicesPresenter'

export default function CarteFranceVitrine(): ReactElement {
  const router = useRouter()
  const [isReady, setIsReady] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) {
      return undefined
    }

    let resizeTimeout: NodeJS.Timeout

    const resizeObserver = new ResizeObserver(() => {
      // Attendre que la taille se stabilise
      clearTimeout(resizeTimeout)
      resizeTimeout = setTimeout(() => {
        setIsReady(true)
      }, 200)
    })

    resizeObserver.observe(containerRef.current)

    return (): void => {
      resizeObserver.disconnect()
      clearTimeout(resizeTimeout)
    }
  }, [])

  const handleDepartementClick = useCallback(
    (codeDepartement: string) => {
      router.push(`/donnees-territoriales/synthese-et-indicateurs/departement/${codeDepartement}`)
    },
    [router]
  )

  const departementsViewModel = transformerDonneesCarteFranceVitrine()

  // RGAA 8.9 (#2416) : un texte est un paragraphe ; rendu inchangé
  const legend = (
    <p
      className="fr-mb-0"
      style={{
        color: 'var(--light-text-title-grey, #161616)',
        fontFamily: 'Marianne',
        fontSize: '1.125rem',
        fontStyle: 'normal',
        fontWeight: 400,
        lineHeight: '1.75rem',
        textAlign: 'center',
      }}
    >
      Cliquez sur un département, ou choisissez-le dans la liste.
    </p>
  )

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        height: '100%',
        width: '100%',
      }}
    >
      {/* On attend que le composant soit prêt avant de charger la carte */}
      {isReady ? (
        <CarteFranceAvecInsets
          donneesDepartements={departementsViewModel}
          legend={legend}
          nomAccessible="Carte des départements"
          onDepartementClick={handleDepartementClick}
        />
      ) : null}
    </div>
  )
}
