'use client'

import { ReactElement, useContext, useState } from 'react'

import { clientContext } from '@/components/shared/ClientContext'
import SelectAsync from '@/components/shared/Select/SelectAsync'
import { UneStructureReadModel } from '@/use-cases/queries/RechercherLesStructures'

export default function SelecteurStructure({ ariaControlsId }: Props): ReactElement {
  const { changerMaStructureAction, pathname, router } = useContext(clientContext)
  const [structure, setStructure] = useState<null | StructureOption>(null)

  return (
    <SelectAsync<StructureOption>
      ariaControlsId={ariaControlsId}
      formatOptionLabel={formatOptionLabel}
      id="structure"
      isClearable={true}
      loadingMessage="Chargement des structures..."
      loadOptions={chargerLesStructures}
      noOptionsMessage={() => 'Rechercher une structure'}
      onChange={(option) => {
        setStructure(option)
        void changerMaStructureAction({ idStructure: option?.value ?? null, path: pathname }).then((result) => {
          if (result[0] === 'OK') {
            router.refresh()
          }
        })
      }}
      placeholder="Choisir une structure"
      value={structure}
    >
      Structure
    </SelectAsync>
  )
}

export async function chargerLesStructures(search: string): Promise<Array<StructureOption>> {
  // Le seuil de 3 caracteres ne s'applique pas aux identifiants de structure, qui peuvent etre courts
  if (search.length < 3 && !/^\d+$/.test(search)) {
    return []
  }
  const response = await fetch(`/api/structures?search=${encodeURIComponent(search)}`)
  if (!response.ok) {
    return []
  }
  const structures = (await response.json()) as ReadonlyArray<UneStructureReadModel>
  return structures.map((uneStructure) => ({
    isFne: uneStructure.isFne,
    label: uneStructure.nom + (uneStructure.commune ? ` — ${uneStructure.commune}` : ''),
    value: Number(uneStructure.uid),
  }))
}

export type StructureOption = Readonly<{
  isFne: boolean
  label: string
  value: number
}>

function formatOptionLabel(option: StructureOption): ReactElement {
  return (
    <span style={{ alignItems: 'center', display: 'flex', gap: '0.5rem', minWidth: 0 }}>
      {option.isFne ? (
        <span className="fr-badge fr-badge--blue-cumulus fr-badge--no-icon fr-badge--sm fr-mb-0">FNE</span>
      ) : (
        <span
          aria-label="Structure"
          className="fr-icon-building-line"
          role="img"
          style={{ color: 'var(--text-mention-grey)' }}
          title="Structure"
        />
      )}
      <span
        style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        title={option.label}
      >
        {option.label}
      </span>
    </span>
  )
}

type Props = Readonly<{
  ariaControlsId: string
}>
