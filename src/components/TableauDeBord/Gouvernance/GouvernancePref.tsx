'use client'

import Link from 'next/link'
import { ReactElement } from 'react'

import styles from './GouvernancePref.module.css'
import TitleIcon from '../../shared/TitleIcon/TitleIcon'
import BlocCard from '../BlocCard'
import tableauDeBordStyles from '../TableauDeBord.module.css'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import { GouvernanceViewModel } from '@/presenters/tableauDeBord/gouvernancePrefPresenter'

// RGAA 8.9 (#2416) : le chiffre et les libellés des cartes sont des paragraphes (icône en span) ; rendu inchangé
export default function GouvernancePref({ gouvernanceViewModel, lienGouvernance }: Props): ReactElement {
  if (isErrorViewModel(gouvernanceViewModel)) {
    return (
      <BlocCard labelledBy="gouvernance">
        <div className="fr-grid-row fr-grid-row--middle space-between fr-pb-2w">
          <div className="fr-grid-row fr-grid-row--middle">
            <TitleIcon icon="compass-3-line" size="medium-large" />
            <div>
              <h2 className="fr-h4 color-blue-france fr-m-0" id="gouvernance">
                Gouvernances
              </h2>
            </div>
          </div>
          {lienGouvernance !== undefined && (
            <Link
              className="fr-btn fr-btn--tertiary fr-btn--icon-right fr-icon-arrow-right-line"
              href={lienGouvernance}
            >
              La gouvernance
            </Link>
          )}
        </div>
        <ul className={`fr-raw-list ${styles.cartesContainer}`}>
          <li className={`${styles.carte} background-blue-france fr-p-3w`}>
            <p className={`${tableauDeBordStyles.indicateurValeur} fr-m-0`}>
              <TitleIcon background="white" balise="span" icon="bank-line" />-
            </p>
            <p className="fr-text--md fr-mb-0" style={{ fontWeight: 500 }}>
              Membres de la gouvernance
            </p>
            <p className="fr-text--xs color-blue-france fr-mb-0">Erreur lors du chargement des données</p>
          </li>
          <li className={`${styles.carte} background-blue-france fr-p-3w`}>
            <p className={`${tableauDeBordStyles.indicateurValeur} fr-m-0`}>
              <TitleIcon background="white" balise="span" icon="community-line" />-
            </p>
            <p className="font-weight-500 fr-mb-0">Collectivité impliquées</p>
            <p className="fr-text--xs color-blue-france fr-mb-0">Erreur lors du chargement des données</p>
          </li>
          <li className={`${styles.carte} background-blue-france fr-p-3w`}>
            <p className={`${tableauDeBordStyles.indicateurValeur} fr-m-0`}>
              <TitleIcon background="white" balise="span" icon="file-download-line" />-
            </p>
            <p className="font-weight-500 fr-mb-0">Feuilles de route déposées</p>
            <p className="fr-text--xs color-blue-france fr-mb-0">Erreur lors du chargement des données</p>
          </li>
        </ul>
      </BlocCard>
    )
  }

  return (
    <BlocCard labelledBy="gouvernance">
      <div className="fr-grid-row fr-grid-row--middle space-between fr-pb-2w">
        <div className="fr-grid-row fr-grid-row--middle">
          <TitleIcon icon="compass-3-line" />
          <div>
            <h2 className="fr-h4 color-blue-france fr-m-0" id="gouvernance">
              Gouvernances
            </h2>
          </div>
        </div>
        {lienGouvernance !== undefined && (
          <Link className="fr-btn fr-btn--tertiary fr-btn--icon-right fr-icon-arrow-right-line" href={lienGouvernance}>
            La gouvernance
          </Link>
        )}
      </div>
      <ul className={`fr-raw-list ${styles.cartesContainer}`}>
        <li className={`${styles.carte} background-blue-france fr-p-3w`}>
          <p className={`${tableauDeBordStyles.indicateurValeur} fr-m-0`}>
            <TitleIcon background="white" balise="span" icon="bank-line" />
            {gouvernanceViewModel.membre.total}
          </p>
          <p className="fr-text--md fr-mb-0" style={{ fontWeight: 500 }}>
            Membres de la gouvernance
          </p>
          <p className="fr-text--xs color-blue-france fr-mb-0">
            dont <span style={{ fontWeight: 700 }}>{gouvernanceViewModel.membre.coporteur} coporteurs</span>
          </p>
        </li>
        <li className={`${styles.carte} background-blue-france fr-p-3w`}>
          <p className={`${tableauDeBordStyles.indicateurValeur} fr-m-0`}>
            <TitleIcon background="white" balise="span" icon="file-download-line" />
            {gouvernanceViewModel.feuilleDeRoute.total}
          </p>
          <p className="fr-text--md fr-mb-0" style={{ fontWeight: 500 }}>
            Feuilles de route déposées
          </p>
          <p className="fr-text--xs color-blue-france fr-mb-0">
            comprenant{' '}
            <span style={{ fontWeight: 700 }}>{gouvernanceViewModel.feuilleDeRoute.action} actions enregistrées</span>
          </p>
        </li>
      </ul>
    </BlocCard>
  )
}

type Props = Readonly<{
  gouvernanceViewModel: ErrorViewModel | GouvernanceViewModel
  lienGouvernance?: string
}>

function isErrorViewModel(viewModel: ErrorViewModel | GouvernanceViewModel): viewModel is ErrorViewModel {
  return 'type' in viewModel
}
