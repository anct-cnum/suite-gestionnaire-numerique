'use client'

import { ReactElement } from 'react'

import { DeclarationAccessibilite } from '@/shared/declarationAccessibilite'

// Pages de l'échantillon audité. Quand la place manque, le tableau défile dans son propre cadre (exception
// « tableau de données » du critère 10.11) ; le cadre n'entre alors dans l'ordre de tabulation que lorsqu'il défile
// réellement, pour être parcouru aux flèches sans ajouter d'arrêt de tabulation inutile en bureau (comme #2246).
export default function TableauEchantillon({ declaration }: Props): ReactElement {
  const racine = declaration.site.url.replace(/\/$/, '')

  return (
    <div className="fr-table fr-table--sm fr-table--no-caption fr-mb-0">
      <div className="fr-table__wrapper">
        {/* Sans rôle « region » ni nom : le tableau porte déjà sa légende (RGAA 9.1, #2357) */}
        <div className="fr-table__container" ref={rendreFocalisableSiDefilant}>
          <div className="fr-table__content">
            <table>
              <caption>Pages de l&apos;échantillon</caption>
              <thead>
                <tr>
                  <th scope="col">N°</th>
                  <th scope="col">Page</th>
                  <th scope="col">Adresse</th>
                </tr>
              </thead>
              <tbody>
                {declaration.echantillon.map((page, index) => (
                  <tr key={page.chemin}>
                    <td>{index + 1}</td>
                    <td>{page.page}</td>
                    <td>{`${racine}${page.chemin}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

function rendreFocalisableSiDefilant(cadre: HTMLDivElement | null): (() => void) | undefined {
  if (cadre === null) {
    return undefined
  }
  function ajuster(): void {
    if (cadre === null) {
      return
    }
    if (cadre.scrollWidth > cadre.clientWidth) {
      cadre.setAttribute('tabindex', '0')
    } else {
      cadre.removeAttribute('tabindex')
    }
  }
  ajuster()
  const observateur = new ResizeObserver(ajuster)
  observateur.observe(cadre)
  return () => {
    observateur.disconnect()
  }
}

type Props = Readonly<{
  declaration: DeclarationAccessibilite
}>
