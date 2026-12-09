import { ReactElement } from 'react'

import TableauAccompagnementsMensuels from './TableauAccompagnementsMensuels'
import Bar from '../../shared/Bar/Bar'
import TitleIcon from '../../shared/TitleIcon/TitleIcon'
import styles from '../TableauDeBord.module.css'
import { CibleChiffresCles, LienVersChiffresCles } from '@/components/shared/ChiffresClesEnTableau/LienVersChiffresCles'
import InformationDepliable, {
  BoutonInformation,
  TexteInformation,
  titreSuiviDuBouton,
} from '@/components/shared/Information/InformationDepliable'
import { formaterEnNombreFrancais } from '@/presenters/shared/number'
import { accompagnementsMensuelsPresenter } from '@/presenters/tableauDeBord/accompagnementsMensuelsPresenter'
import { AccompagnementsRealisesResult } from '@/use-cases/queries/fetchAccompagnementsRealises'

export type AccompagnementsRealisesEtat =
  | Readonly<{ message: string; statut: 'erreur' }>
  | Readonly<{ resultat: AccompagnementsRealisesResult; statut: 'charge' }>
  | Readonly<{ statut: 'chargement' }>

// RGAA 8.9 (#2416) : le chiffre et les libellés de la carte sont des paragraphes (icône en span) ; rendu inchangé
export default function AccompagnementsRealisesView({ cibleTableau, etat }: ViewProps): ReactElement {
  if (etat.statut === 'chargement') {
    return (
      <>
        <div className="background-blue-france fr-p-3w fr-ml-1w">
          <p className={`${styles.indicateurValeur} fr-m-0`}>
            <TitleIcon background="white" balise="span" icon="compass-3-line" />
            <span className="color-grey">...</span>
          </p>
          <InformationDepliable>
            <p className="font-weight-500 fr-mb-0">
              <span> Accompagnements réalisés</span>
              <BoutonInformation libelle="Plus d'information sur les accompagnements réalisés" />
            </p>
            <TexteInformation>
              <p className="fr-text--sm fr-mb-0">
                Depuis <strong>2021</strong>, avec les dispositifs <strong>Conseillers Numériques</strong> et
                <strong>Aidants Connect.</strong>
              </p>
            </TexteInformation>
          </InformationDepliable>
        </div>
        <div className="background-blue-france fr-p-3w fr-ml-1w fr-mt-1w">
          <InformationDepliable>
            <div>
              <h3 className={`fr-text--md fr-m-0 font-weight-500 fr-text-default--grey ${titreSuiviDuBouton}`}>
                Accompagnements des 6 derniers mois
              </h3>
              <BoutonInformation libelle="Plus d'information sur les accompagnements des 6 derniers mois" />
            </div>
            <TexteInformation>
              <p className="fr-text--sm fr-mb-0">
                Accompagnements saisis sur <strong>La Coop.</strong>
              </p>
            </TexteInformation>
          </InformationDepliable>
          <div className="fr-text--sm color-grey fr-mt-2w">Chargement...</div>
        </div>
      </>
    )
  }

  if (etat.statut === 'erreur') {
    return (
      <>
        <div className="background-blue-france fr-p-3w fr-ml-1w">
          <p className={`${styles.indicateurValeur} fr-m-0`}>
            <TitleIcon background="white" balise="span" icon="error-warning-line" />—
          </p>
          <InformationDepliable>
            <p className="font-weight-500 fr-mb-0">
              <span> Accompagnements réalisés</span>
              <BoutonInformation libelle="Plus d'information sur les accompagnements réalisés" />
            </p>
            <TexteInformation>
              <p className="fr-text--sm fr-mb-0">
                Depuis <strong>2021</strong>, avec les dispositifs <strong>Conseillers Numériques</strong> et
                <strong>Aidants Connect.</strong>
              </p>
            </TexteInformation>
          </InformationDepliable>
          <p className="fr-text--xs color-blue-france fr-mb-0">{etat.message}</p>
        </div>
        <div className="background-blue-france fr-p-3w fr-ml-1w fr-mt-1w">
          <InformationDepliable>
            <div>
              <h3 className={`fr-text--md fr-m-0 font-weight-500 fr-text-default--grey ${titreSuiviDuBouton}`}>
                Accompagnements des 6 derniers mois
              </h3>
              <BoutonInformation libelle="Plus d'information sur les accompagnements des 6 derniers mois" />
            </div>
            <TexteInformation>
              <p className="fr-text--sm fr-mb-0">Accompagnements saisis sur La Coop</p>
            </TexteInformation>
          </InformationDepliable>
          <p className="fr-text--xs color-blue-france fr-mb-0">{etat.message}</p>
        </div>
      </>
    )
  }

  const { resultat } = etat
  const mois = accompagnementsMensuelsPresenter(resultat.repartitionMensuelle)
  // Tokens DSFR lus sur le canvas : bleu France 525 pour les mois passés, 113 (625 en sombre) pour le mois en cours
  const backgroundColor = mois.map(({ enCours }) =>
    enCours ? 'var(--blue-france-sun-113-625)' : 'var(--blue-france-main-525)'
  )

  return (
    <>
      <div className="background-blue-france fr-p-3w fr-ml-1w">
        <p className={`${styles.indicateurValeur} fr-m-0`}>
          <TitleIcon background="white" balise="span" icon="compass-3-line" />
          {formaterEnNombreFrancais(resultat.nombreTotal)}
        </p>
        <InformationDepliable>
          <p className="font-weight-500 fr-mb-0">
            <span> Accompagnements réalisés</span>
            <BoutonInformation libelle="Plus d'information sur les accompagnements réalisés" />
          </p>
          <TexteInformation>
            <p className="fr-text--sm fr-mb-0">
              Depuis 2021, avec les dispositifs <strong>Conseillers Numériques</strong> et{' '}
              <strong>Aidants Connect</strong>
            </p>
          </TexteInformation>
        </InformationDepliable>
      </div>
      <div className="background-blue-france fr-p-3w fr-ml-1w fr-mt-1w">
        <Bar
          backgroundColor={backgroundColor}
          data={mois.map((item) => item.nombre)}
          etiquettesValeurs={mois.map((item) => item.nombreAffiche)}
          header={
            <InformationDepliable>
              <div>
                <h3 className={`fr-text--md fr-m-0 font-weight-500 fr-text-default--grey ${titreSuiviDuBouton}`}>
                  Accompagnements des 6 derniers mois
                </h3>
                <BoutonInformation libelle="Plus d'information sur les accompagnements des 6 derniers mois" />
              </div>
              <TexteInformation>
                <p className="fr-text--sm fr-mb-0">
                  Accompagnements saisis sur <strong>La Coop.</strong>
                </p>
              </TexteInformation>
            </InformationDepliable>
          }
          labels={mois.map((item) => item.libelleAxe)}
          nomAccessible="Histogramme des accompagnements des 6 derniers mois"
        />
        {/* RGAA 1.1 : l'alternative suit immédiatement le canvas de l'histogramme */}
        <p className="fr-mt-1w fr-mb-0">
          <LienVersChiffresCles cible={cibleTableau}>
            Voir les données de l&apos;histogramme en tableau
          </LienVersChiffresCles>
        </p>
      </div>
    </>
  )
}

export function TableauAccompagnementsRealises({ etat }: Props): ReactElement {
  switch (etat.statut) {
    case 'charge':
      return (
        <TableauAccompagnementsMensuels mois={accompagnementsMensuelsPresenter(etat.resultat.repartitionMensuelle)} />
      )
    case 'chargement':
      return <p className="fr-text--sm fr-mb-0">Chargement...</p>
    case 'erreur':
      return <p className="fr-text--sm fr-mb-0">{etat.message}</p>
  }
}

type Props = Readonly<{
  etat: AccompagnementsRealisesEtat
}>

type ViewProps = Props &
  Readonly<{
    cibleTableau: CibleChiffresCles
  }>
