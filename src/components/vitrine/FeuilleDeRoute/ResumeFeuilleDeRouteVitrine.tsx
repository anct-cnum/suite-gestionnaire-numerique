import { PropsWithChildren, ReactElement } from 'react'

import DocumentFeuilleDeRouteVitrine from './DocumentFeuilleDeRouteVitrine'
import localStyles from './ResumeFeuilleDeRouteVitrine.module.css'
import styles from '../../FeuillesDeRoute/FeuillesDeRoute.module.css'
import TitleIcon from '../../shared/TitleIcon/TitleIcon'
import { FeuilleDeRouteViewModel } from '@/presenters/feuillesDeRoutePresenter'

/**
 * Version vitrine du composant ResumeFeuilleDeRoute
 * Sans les boutons d'édition et sans le contexte gouvernance
 */
export default function ResumeFeuilleDeRouteVitrine({ children, feuilleDeRoute }: Props): ReactElement {
  return (
    <div aria-label={feuilleDeRoute.nom} className={localStyles.card} role="region">
      <div className={styles['align-items']}>
        <TitleIcon icon="survey-line" />
      </div>
      <div className="fr-mb-3w">
        <h2 className="fr-h3 color-blue-france fr-mb-1w">{feuilleDeRoute.nom}</h2>
        {/* RGAA 8.9 (#2416) : porteur et nombre de bénéficiaires et co-financeurs dans un paragraphe ; rendu inchangé */}
        <p className="fr-mb-0">
          {feuilleDeRoute.porteur === undefined ? (
            <span className="fr-tag">Aucune structure porteuse</span>
          ) : (
            <span className="fr-tag">{feuilleDeRoute.porteur.label}</span>
          )}{' '}
          <span>{feuilleDeRoute.wordingNombreCofinanceursEtBeneficiaires}</span>
        </p>
      </div>
      <div className={localStyles.innerCard}>
        <div className={styles['align-items']}>
          {/* RGAA 9.1 (#2357) : introduit la liste des actions, c'est un titre ; rendu inchangé (taille et couleur du texte) */}
          <h3 className="fr-text--md fr-text--bold fr-text-default--grey fr-mb-0">
            {feuilleDeRoute.nombreDActionsAttachees}
          </h3>
        </div>
        <hr className="fr-mb-1w fr-py-1w" />
        {children}
        <div className="container">
          <div className="fr-grid-row fr-grid-row--gutters">
            <div className="fr-col-12 fr-col-md-4">
              <p className="fr-text--bold fr-mb-1w fr-mb-md-0">Budget total de la feuille de route</p>
            </div>
            <div className="fr-col-12 fr-col-md-8">
              <p className={`fr-text--bold fr-mb-1w ${localStyles.budgetValue}`}>{feuilleDeRoute.totaux.budget}</p>
              <p className={`fr-mb-0 ${localStyles.budgetValue}`}>{feuilleDeRoute.wordingDetailDuBudget}</p>
            </div>
          </div>
        </div>
      </div>
      {feuilleDeRoute.pieceJointe ? (
        <DocumentFeuilleDeRouteVitrine
          nomFeuilleDeRoute={feuilleDeRoute.nom}
          pieceJointe={feuilleDeRoute.pieceJointe}
        />
      ) : null}
    </div>
  )
}

type Props = PropsWithChildren<
  Readonly<{
    feuilleDeRoute: FeuilleDeRouteViewModel
  }>
>
