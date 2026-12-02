'use client'

import Link from 'next/link'
import { ReactElement, ReactNode } from 'react'

import BlocCard from './BlocCard'
import styles from './TableauDeBord.module.css'
import Dot from '../shared/Dot/Dot'
import Doughnut from '../shared/Doughnut/Doughnut'
import TableauVide from '../shared/TableauVide/TableauVide'
import TitleIcon from '../shared/TitleIcon/TitleIcon'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import { FinancementsStructureViewModel } from '@/presenters/tableauDeBord/financementsStructurePresenter'

export default function FinancementsStructure({
  libelles = libellesStructure,
  lienFinancements,
  viewModel,
}: Props): ReactElement {
  if (isErrorViewModel(viewModel)) {
    return (
      <BlocCard labelledBy="financements-structure">
        <div className="fr-grid-row fr-grid-row--middle space-between fr-pb-2w">
          <div className="fr-grid-row fr-grid-row--middle">
            <TitleIcon icon="pen-nib-line" />
            <div>
              <h2 className="fr-h4 color-blue-france fr-m-0" id="financements-structure">
                Financements
              </h2>
              <p className="fr-m-0 fr-text--md fr-mb-0" style={{ fontWeight: 500 }}>
                {libelles.sousTitre}
              </p>
            </div>
          </div>
          {lienFinancements === undefined ? null : (
            <Link
              className="fr-btn fr-btn--tertiary fr-btn--icon-right fr-icon-arrow-right-line"
              href={lienFinancements}
            >
              Les demandes en cours
            </Link>
          )}
        </div>
        <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'center', padding: '2rem' }}>
          <div style={{ textAlign: 'center' }}>
            <TitleIcon background="white" icon="error-warning-line" />
            <div className="fr-text--sm color-blue-france fr-mt-2w">{viewModel.message}</div>
          </div>
        </div>
      </BlocCard>
    )
  }

  const aDesFinancements = viewModel.ventilationSubventionsParEnveloppe.length > 0

  return (
    <BlocCard labelledBy="financements-structure">
      <div className="fr-grid-row fr-grid-row--middle space-between fr-pb-3w fr-mb-3w separator">
        <div className="fr-grid-row fr-grid-row--middle">
          <TitleIcon icon="pen-nib-line" />
          <div>
            <h2 className="fr-h4 color-blue-france fr-m-0" id="financements-structure">
              Financements
            </h2>
            <p className="fr-m-0 fr-text--md" style={{ fontWeight: 500 }}>
              {libelles.sousTitre}
            </p>
          </div>
        </div>
        {lienFinancements === undefined ? null : (
          <Link className="fr-btn fr-btn--tertiary fr-btn--icon-right fr-icon-arrow-right-line" href={lienFinancements}>
            Les demandes en cours
          </Link>
        )}
      </div>
      {aDesFinancements ? (
        <div className="fr-grid-row">
          <div className={`fr-col-4 fr-mr-4w fr-pr-4w ${styles.separator} center`}>
            <div className={styles['demi-doughnut']}>
              <Doughnut
                backgroundColor={viewModel.ventilationSubventionsParEnveloppe.map((detail) => detail.couleurGraphique)}
                data={viewModel.ventilationSubventionsParEnveloppe.map((detail) => detail.montant)}
                isFull={false}
                labels={viewModel.ventilationSubventionsParEnveloppe.map((detail) => detail.label)}
              />
            </div>
            <div className={`fr-h3 fr-mb-1w color-blue-france ${styles['remonter-donnee']}`}>
              {viewModel.totalFinancements}
            </div>
            <div className="fr-text--sm fr-mb-0" style={{ fontWeight: 500 }}>
              Financements engagés par l&apos;État
            </div>
            {libelles.afficherNombre ? (
              <div className="fr-text--xs color-blue-france fr-mb-0">
                comprenant {viewModel.ventilationSubventionsParEnveloppe.length}{' '}
                {viewModel.ventilationSubventionsParEnveloppe.length > 1 ? 'financements' : 'financement'}
              </div>
            ) : null}
          </div>
          <div className="fr-col">
            <div style={{ fontWeight: 500 }}>Dont</div>
            <ul>
              {viewModel.ventilationSubventionsParEnveloppe.map((detail) => (
                <li
                  className="fr-grid-row fr-btns-group--space-between fr-mb-1w"
                  key={detail.label}
                  style={{ listStyle: 'none' }}
                >
                  <div>
                    <Dot color={detail.color} /> {detail.label}
                  </div>
                  <div style={{ fontWeight: 700 }}>{detail.total}</div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <TableauVide variante="bleuFrance">{libelles.aucunFinancement}</TableauVide>
      )}
    </BlocCard>
  )
}

const libellesStructure: Libelles = {
  afficherNombre: false,
  aucunFinancement: (
    <>
      <span className="fr-text--bold">👻 Aucun financement trouvé</span>
      {' pour la structure'}
    </>
  ),
  sousTitre: 'Chiffres clés de vos financements',
}

// afficherNombre : une ligne par enveloppe de la liste « Dont », comme sur la maquette (#2371)
type Libelles = Readonly<{ afficherNombre: boolean; aucunFinancement: ReactNode; sousTitre: string }>

function isErrorViewModel(viewModel: ErrorViewModel | FinancementsStructureViewModel): viewModel is ErrorViewModel {
  return 'type' in viewModel
}

type Props = Readonly<{
  libelles?: Libelles
  lienFinancements?: string
  viewModel: ErrorViewModel | FinancementsStructureViewModel
}>
