'use client'

import { ReactElement } from 'react'

import ResumeActionVitrine from './ResumeActionVitrine'
import ResumeFeuilleDeRouteVitrine from './ResumeFeuilleDeRouteVitrine'
import SectionSources from '../SyntheseEtIndicateurs/SectionSources'
import { FeuilleDeRouteViewModel, FeuillesDeRouteViewModel } from '@/presenters/feuillesDeRoutePresenter'

/**
 * Composant vitrine pour afficher les feuilles de route
 * Réutilise les composants existants de FeuillesDeRoute mais adapté pour la vitrine
 */
export default function FeuilleDeRouteVitrine({ feuillesDeRouteViewModel }: Props): ReactElement {
  return (
    <div className="fr-pr-md-10w">
      {/* RGAA 9.3 (#2414) : pas de liste autour du contenu de la page ; chaque feuille de route est une région nommée.
          fr-pb-1v reprend l'espacement de l'ancien <li> pour ne pas changer le rendu. */}
      {feuillesDeRouteViewModel.feuillesDeRoute.map((feuilleDeRoute: FeuilleDeRouteViewModel) => (
        <div className="fr-pb-1v" key={feuilleDeRoute.uid}>
          <ResumeFeuilleDeRouteVitrine feuilleDeRoute={feuilleDeRoute}>
            {feuilleDeRoute.actions.length > 0 && (
              <ResumeActionVitrine actions={feuilleDeRoute.actions} uidFeuilleDeRoute={feuilleDeRoute.uid} />
            )}
          </ResumeFeuilleDeRouteVitrine>
        </div>
      ))}

      <SectionSources />
    </div>
  )
}

type Props = Readonly<{
  feuillesDeRouteViewModel: FeuillesDeRouteViewModel
}>
