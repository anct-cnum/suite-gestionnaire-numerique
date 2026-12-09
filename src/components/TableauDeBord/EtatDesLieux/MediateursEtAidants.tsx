import { ReactElement } from 'react'

import TitleIcon from '../../shared/TitleIcon/TitleIcon'
import styles from '../TableauDeBord.module.css'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import InformationDepliable, {
  BoutonInformation,
  TexteInformation,
} from '@/components/shared/Information/InformationDepliable'
import { MediateursEtAidantsViewModel } from '@/presenters/tableauDeBord/mediateursEtAidantsPresenter'

// RGAA 8.9 (#2416) : le chiffre et les libellés de la carte sont des paragraphes (icône en span) ; rendu inchangé
export default function MediateursEtAidants({ viewModel }: Props): ReactElement {
  if (isErrorViewModel(viewModel)) {
    return (
      <div className="background-blue-france fr-p-3w fr-mb-1w fr-ml-1w">
        <p className={`${styles.indicateurValeur} fr-m-0`}>
          <TitleIcon background="white" balise="span" icon="error-warning-line" />—
        </p>
        <InformationDepliable>
          <p className="font-weight-500 fr-mb-0">
            <span>Médiateurs et aidants numériques</span>
            <BoutonInformation libelle="Plus d'information sur les médiateurs et aidants numériques" />
          </p>
          <TexteInformation>
            <p className="fr-text--sm fr-mb-0">
              Professionnels inscrits sur <strong>la Coop</strong> et/ou labellisés <strong>Aidants Connect.</strong>
            </p>
          </TexteInformation>
        </InformationDepliable>
        <p className="fr-text--xs color-blue-france fr-mb-0">{viewModel.message}</p>
      </div>
    )
  }

  return (
    <div className="background-blue-france fr-p-3w fr-mb-1w fr-ml-1w">
      <p className={`${styles.indicateurValeur} fr-m-0`}>
        <TitleIcon background="white" balise="span" icon="map-pin-user-line" />
        {viewModel.total}
      </p>
      <InformationDepliable>
        <p className="font-weight-500 fr-mb-0">
          <span>Médiateurs et aidants numériques</span>
          <BoutonInformation libelle="Plus d'information sur les médiateurs et aidants numériques" />
        </p>
        <TexteInformation>
          <p className="fr-text--sm fr-mb-0">
            Professionnels inscrits sur <strong>la Coop</strong> et/ou labellisés <strong>Aidants Connect</strong>
          </p>
        </TexteInformation>
      </InformationDepliable>
    </div>
  )
}

function isErrorViewModel(viewModel: ErrorViewModel | MediateursEtAidantsViewModel): viewModel is ErrorViewModel {
  return 'type' in viewModel
}

type Props = Readonly<{
  viewModel: ErrorViewModel | MediateursEtAidantsViewModel
}>
