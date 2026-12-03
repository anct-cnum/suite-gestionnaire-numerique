import Link from 'next/link'
import { ReactElement } from 'react'

import Table from '../shared/Table/Table'
import { GroupementsViewModel } from '@/presenters/groupementsPresenter'

export default function Groupements({ viewModel }: Props): ReactElement {
  return (
    <section>
      <h1>Groupements</h1>
      <p className="fr-text--sm fr-text-mention--grey">
        Hubs et grands réseaux. Le périmètre d’un grand réseau est la liste de ses structures, que vous pouvez modifier
        depuis sa fiche. Celui d’un hub est son territoire.
      </p>
      <Table enTetes={['Nom', 'Type', 'Périmètre']} multiline={true} titre="Groupements">
        {viewModel.map((groupement) => (
          <tr key={groupement.id}>
            <td>
              <Link className="fr-link" href={groupement.lien}>
                {groupement.nom}
              </Link>
            </td>
            <td>{groupement.type}</td>
            <td>{groupement.perimetre}</td>
          </tr>
        ))}
      </Table>
    </section>
  )
}

type Props = Readonly<{
  viewModel: GroupementsViewModel
}>
