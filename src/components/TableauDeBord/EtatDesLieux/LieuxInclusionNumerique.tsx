import { ReactElement } from 'react'

import TitleIcon from '../../shared/TitleIcon/TitleIcon'
import styles from '../TableauDeBord.module.css'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import InformationDepliable, {
  BoutonInformation,
  TexteInformation,
} from '@/components/shared/Information/InformationDepliable'
import { LieuxInclusionNumeriqueViewModel } from '@/presenters/tableauDeBord/lieuxInclusionNumeriquePresenter'

// RGAA 8.9 (#2416) : le chiffre et les libellés de la carte sont des paragraphes (icône en span) ; rendu inchangé
export default function LieuxInclusionNumerique({ viewModel }: Props): ReactElement {
  if (isErrorViewModel(viewModel)) {
    return (
      <div className="background-blue-france fr-p-3w fr-mb-1w fr-ml-1w">
        <p className={`${styles.indicateurValeur} fr-m-0`}>
          <TitleIcon background="white" balise="span" icon="error-warning-line" />—
        </p>
        <p className="font-weight-500 fr-mb-0">Lieux d&apos;inclusion numérique</p>
        <p className="fr-text--xs color-blue-france fr-mb-0">{viewModel.message}</p>
      </div>
    )
  }

  return (
    <div className="background-blue-france fr-p-3w fr-mb-1w fr-ml-1w">
      <p className={`${styles.indicateurValeur} fr-m-0`}>
        <TitleIcon background="white" balise="span" icon="map-pin-2-line" />
        {viewModel.nombreLieux}
      </p>
      <InformationDepliable>
        <p className="font-weight-500 fr-mb-0">
          <span>Lieux d&apos;inclusion numérique</span>
          <BoutonInformation libelle="Plus d'information sur les lieux d'inclusion numérique" />
        </p>
        <TexteInformation>
          <p className="fr-text--sm fr-mb-0">
            Lieux référencés sur la <strong>Cartographie nationale</strong> des lieux d&apos;inclusion numérique.
          </p>
        </TexteInformation>
      </InformationDepliable>
    </div>
  )
}

function isErrorViewModel(viewModel: ErrorViewModel | LieuxInclusionNumeriqueViewModel): viewModel is ErrorViewModel {
  return 'type' in viewModel
}

type Props = Readonly<{
  viewModel: ErrorViewModel | LieuxInclusionNumeriqueViewModel
}>
