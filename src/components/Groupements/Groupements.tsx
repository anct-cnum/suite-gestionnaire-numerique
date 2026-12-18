'use client'

import Link from 'next/link'
import { ReactElement, useContext } from 'react'

import BarreRecherche from '../shared/BarreRecherche/BarreRecherche'
import { clientContext } from '../shared/ClientContext'
import PageTitle from '../shared/PageTitle/PageTitle'
import Pagination from '../shared/Pagination/Pagination'
import Table from '../shared/Table/Table'
import TitleIcon from '../shared/TitleIcon/TitleIcon'
import { GroupementDeLaListeViewModel, GroupementsViewModel } from '@/presenters/groupementsPresenter'

export default function Groupements({ viewModel }: Props): ReactElement {
  const { router, searchParams } = useContext(clientContext)

  // Recherche par nom : pilotée par l'URL, remet à la première page.
  function rechercher(valeur: string): void {
    const params = new URLSearchParams(searchParams)
    params.delete('page')
    if (valeur === '') {
      params.delete('recherche')
    } else {
      params.set('recherche', valeur)
    }
    const query = params.toString()
    router.push(query === '' ? '/groupements' : `/groupements?${query}`)
  }

  return (
    <>
      <PageTitle margin="fr-mt-5w fr-mb-3w">
        <TitleIcon icon="community-line" />
        Groupements
      </PageTitle>

      <ul aria-label="Synthèse des groupements" className="fr-grid-row fr-grid-row--gutters fr-pb-3w">
        <CarteDeSynthese
          indicateur={viewModel.synthese.grandsReseaux}
          libelle="Grands réseaux"
          surLeTotal={viewModel.synthese.surLeTotal}
        />
        <CarteDeSynthese
          indicateur={viewModel.synthese.hubs}
          libelle="Hubs"
          surLeTotal={viewModel.synthese.surLeTotal}
        />
      </ul>

      <div className="fr-grid-row fr-mb-2w">
        <div className="fr-col-12 fr-col-md-4">
          <BarreRecherche
            label="Rechercher un groupement"
            rechercher={rechercher}
            valeurInitiale={searchParams.get('recherche') ?? ''}
          />
        </div>
      </div>

      {viewModel.groupements.length === 0 ? (
        <p className="fr-text--md fr-text--bold">Aucun groupement ne correspond à votre recherche.</p>
      ) : (
        <Table
          enTetes={['Groupement', 'Structure de rattachement', 'Structures rattachées', 'Gestionnaires', 'Actions']}
          multiline={true}
          titre="Groupements"
        >
          {viewModel.groupements.map((groupement) => (
            <LigneGroupement groupement={groupement} key={groupement.id} />
          ))}
        </Table>
      )}

      {viewModel.afficherLaPagination ? (
        <div className="fr-grid-row fr-grid-row--center fr-mt-3w">
          <Pagination pathname="/groupements" totalUtilisateurs={viewModel.total} />
        </div>
      ) : null}
    </>
  )
}

function CarteDeSynthese({ indicateur, libelle, surLeTotal }: CarteDeSyntheseProps): ReactElement {
  return (
    <li className="fr-col-12 fr-col-md-4">
      <div className="fr-background-alt--blue-france fr-p-2w" style={{ borderRadius: '1rem' }}>
        <p className="fr-h5 fr-text-title--blue-france fr-m-0">{indicateur}</p>
        <p className="fr-text--sm fr-text-title--blue-france fr-text--bold fr-m-0">{libelle}</p>
        <p className="fr-text--xs fr-text-title--blue-france fr-m-0">{surLeTotal}</p>
      </div>
    </li>
  )
}

function LigneGroupement({ groupement }: LigneGroupementProps): ReactElement {
  const voir = `Voir le groupement ${groupement.nom}`

  return (
    <tr>
      <td>
        <p className="fr-text--sm fr-text--bold fr-m-0">{groupement.nom}</p>
        <p className="fr-text--xs fr-text-mention--grey fr-m-0">{groupement.type}</p>
      </td>
      <td>
        <p className="fr-text--sm fr-m-0">{groupement.structureDeRattachement.nom}</p>
        <p className="fr-text--xs fr-text-mention--grey fr-m-0">{groupement.structureDeRattachement.identifiant}</p>
      </td>
      <td>
        <Link className="fr-link" href={groupement.lien}>
          {groupement.nombreDeStructures}
        </Link>
      </td>
      <td>{groupement.nombreDeGestionnaires}</td>
      <td className="fr-cell--right">
        <Link className="fr-btn fr-btn--tertiary fr-btn--sm fr-icon-eye-line" href={groupement.lien} title={voir}>
          {voir}
        </Link>
      </td>
    </tr>
  )
}

type Props = Readonly<{
  viewModel: GroupementsViewModel
}>

type CarteDeSyntheseProps = Readonly<{
  indicateur: string
  libelle: string
  surLeTotal: string
}>

type LigneGroupementProps = Readonly<{
  groupement: GroupementDeLaListeViewModel
}>
