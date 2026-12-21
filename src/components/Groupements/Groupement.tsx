'use client'

import Link from 'next/link'
import { ReactElement } from 'react'

import Table from '../shared/Table/Table'
import { GroupementViewModel, StructureDuReseauViewModel } from '@/presenters/groupementsPresenter'

// Fiche d'un grand réseau, consultée par l'administrateur : l'ajout et le détachement de structures reviennent
// au gestionnaire du réseau, depuis sa liste des structures (#2473, RG2).
export default function Groupement({ viewModel }: Props): ReactElement {
  return (
    <section>
      <h1>{viewModel.nom}</h1>
      <p className="fr-badge fr-badge--no-icon fr-badge--info">{viewModel.type}</p>

      <h2 className="fr-h4 fr-mt-4w">Structures rattachées ({viewModel.structuresRattachees.length})</h2>
      {viewModel.structuresRattachees.length === 0 ? (
        <p>Aucune structure n’est rattachée à ce réseau.</p>
      ) : (
        <Table enTetes={['Structure', 'SIRET', 'Commune', 'Origine']} multiline={true} titre="Structures rattachées">
          {viewModel.structuresRattachees.map((structureDuReseau) => (
            <LigneStructure key={structureDuReseau.id} structure={structureDuReseau}>
              <td>{structureDuReseau.origine}</td>
            </LigneStructure>
          ))}
        </Table>
      )}

      {viewModel.structuresDetachees.length === 0 ? null : (
        <>
          <h2 className="fr-h4 fr-mt-4w">Structures détachées ({viewModel.structuresDetachees.length})</h2>
          <p className="fr-text--sm fr-text-mention--grey">
            Une structure détachée n’est plus dans le périmètre du réseau, et l’import des groupements ne la rattache
            pas de nouveau.
          </p>
          <Table
            enTetes={['Structure', 'SIRET', 'Commune', 'Détachée le']}
            multiline={true}
            titre="Structures détachées"
          >
            {viewModel.structuresDetachees.map((structureDuReseau) => (
              <LigneStructure key={structureDuReseau.id} structure={structureDuReseau}>
                <td>{structureDuReseau.detacheeLe}</td>
              </LigneStructure>
            ))}
          </Table>
        </>
      )}
    </section>
  )
}

function LigneStructure({ children, structure }: PropsLigne): ReactElement {
  return (
    <tr>
      <td>
        <Link className="fr-link" href={structure.lien}>
          {structure.nom}
        </Link>
      </td>
      <td>{structure.siret}</td>
      <td>{structure.localisation}</td>
      {children}
    </tr>
  )
}

type Props = Readonly<{
  viewModel: GroupementViewModel
}>

type PropsLigne = Readonly<{
  children: ReactElement
  structure: StructureDuReseauViewModel
}>
