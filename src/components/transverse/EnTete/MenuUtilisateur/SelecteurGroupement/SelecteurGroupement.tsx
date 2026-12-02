'use client'

import { ReactElement, useContext } from 'react'

import groupements from '../../../../../../ressources/groupements.json'
import { clientContext } from '@/components/shared/ClientContext'
import Select from '@/components/shared/Select/Select'

export default function SelecteurGroupement({ ariaControlsId }: Props): ReactElement {
  const { changerMonGroupementAction, pathname, router, sessionUtilisateurViewModel } = useContext(clientContext)

  return (
    <Select
      ariaControlsId={ariaControlsId}
      id="groupement"
      name="groupement"
      onChange={(option) => {
        if (option !== null) {
          void changerDeGroupement(option.value)
        }
      }}
      options={groupements.map((groupement) => ({
        id: `groupement-${groupement.id}`,
        isSelected: groupement.id === sessionUtilisateurViewModel.groupementId,
        label: groupement.nom,
        value: `${groupement.id}`,
      }))}
    >
      Groupement
    </Select>
  )

  async function changerDeGroupement(idGroupement: string): Promise<void> {
    const result = await changerMonGroupementAction({ nouvelIdGroupement: Number(idGroupement), path: pathname })
    if (result[0] === 'OK') {
      router.refresh()
    }
  }
}

type Props = Readonly<{
  ariaControlsId: string
}>
