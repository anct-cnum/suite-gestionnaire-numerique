'use client'

import Link from 'next/link'
import { ReactElement, useContext, useState } from 'react'

import { clientContext } from '../shared/ClientContext'
import { Notification } from '../shared/Notification/Notification'
import SelectAsync from '../shared/Select/SelectAsync'
import Table from '../shared/Table/Table'
import {
  chargerLesStructures,
  StructureOption,
} from '../transverse/EnTete/MenuUtilisateur/SelecteurStructure/SelecteurStructure'
import { GroupementViewModel, StructureDuReseauViewModel } from '@/presenters/groupementsPresenter'

export default function Groupement({ viewModel }: Props): ReactElement {
  return (
    <section>
      <h1>{viewModel.nom}</h1>
      <p className="fr-badge fr-badge--no-icon fr-badge--info">{viewModel.type}</p>
      {viewModel.estReseau ? (
        <Reseau viewModel={viewModel} />
      ) : (
        <>
          <h2 className="fr-h4 fr-mt-4w">Territoire</h2>
          <p>{viewModel.territoire}</p>
          <p className="fr-text--sm fr-text-mention--grey">
            Un hub voit les structures, les lieux et les activités de son territoire : il n’y a pas de structure à lui
            rattacher. Le territoire est mis à jour par l’import des groupements.
          </p>
        </>
      )}
    </section>
  )
}

function Reseau({ viewModel }: Props): ReactElement {
  const { detacherUneStructureDUnReseauAction, pathname, rattacherUneStructureAUnReseauAction, router } =
    useContext(clientContext)
  const [structure, setStructure] = useState<null | StructureOption>(null)
  // Structure dont l'enregistrement est en cours (désactive ses boutons).
  const [idEnCours, setIdEnCours] = useState<null | number>(null)

  async function rattacher(structureId: number): Promise<void> {
    setIdEnCours(structureId)
    const messages = await rattacherUneStructureAUnReseauAction({
      groupementId: viewModel.id,
      path: pathname,
      structureId,
    })
    setIdEnCours(null)
    if (messages.includes('OK')) {
      Notification('success', { description: 'rattachée', title: 'Structure ' })
      setStructure(null)
      router.refresh()
    } else {
      Notification('error', { description: messages.join(' · '), title: 'Erreur : ' })
    }
  }

  async function detacher(structureId: number): Promise<void> {
    setIdEnCours(structureId)
    const messages = await detacherUneStructureDUnReseauAction({
      groupementId: viewModel.id,
      path: pathname,
      structureId,
    })
    setIdEnCours(null)
    if (messages.includes('OK')) {
      Notification('success', { description: 'détachée', title: 'Structure ' })
      router.refresh()
    } else {
      Notification('error', { description: messages.join(' · '), title: 'Erreur : ' })
    }
  }

  return (
    <>
      <h2 className="fr-h4 fr-mt-4w">Rattacher une structure</h2>
      <div className="fr-grid-row fr-grid-row--gutters fr-grid-row--bottom">
        <div className="fr-col-12 fr-col-md-8">
          <SelectAsync<StructureOption>
            id="structure-a-rattacher"
            isClearable={true}
            loadingMessage="Chargement des structures..."
            loadOptions={chargerLesStructures}
            noOptionsMessage={() => 'Rechercher une structure par son nom ou son identifiant'}
            onChange={setStructure}
            placeholder="Choisir une structure"
            value={structure}
          >
            Structure
          </SelectAsync>
        </div>
        <div className="fr-col-12 fr-col-md-4">
          <button
            className="fr-btn"
            disabled={structure === null || idEnCours !== null}
            onClick={() => {
              if (structure !== null) {
                void rattacher(structure.value)
              }
            }}
            type="button"
          >
            Rattacher
          </button>
        </div>
      </div>

      <h2 className="fr-h4 fr-mt-4w">Structures rattachées ({viewModel.structuresRattachees.length})</h2>
      {viewModel.structuresRattachees.length === 0 ? (
        <p>Aucune structure n’est rattachée à ce réseau.</p>
      ) : (
        <Table
          enTetes={['Structure', 'SIRET', 'Commune', 'Origine', 'Action']}
          multiline={true}
          titre="Structures rattachées"
        >
          {viewModel.structuresRattachees.map((structureDuReseau) => (
            <LigneStructure key={structureDuReseau.id} structure={structureDuReseau}>
              <td>{structureDuReseau.origine}</td>
              <td>
                <button
                  className="fr-btn fr-btn--secondary fr-btn--sm"
                  disabled={idEnCours !== null}
                  onClick={() => {
                    void detacher(structureDuReseau.id)
                  }}
                  title={`Détacher ${structureDuReseau.nom}`}
                  type="button"
                >
                  Détacher
                </button>
              </td>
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
            enTetes={['Structure', 'SIRET', 'Commune', 'Détachée le', 'Action']}
            multiline={true}
            titre="Structures détachées"
          >
            {viewModel.structuresDetachees.map((structureDuReseau) => (
              <LigneStructure key={structureDuReseau.id} structure={structureDuReseau}>
                <td>{structureDuReseau.detacheeLe}</td>
                <td>
                  <button
                    className="fr-btn fr-btn--tertiary fr-btn--sm"
                    disabled={idEnCours !== null}
                    onClick={() => {
                      void rattacher(structureDuReseau.id)
                    }}
                    title={`Rattacher de nouveau ${structureDuReseau.nom}`}
                    type="button"
                  >
                    Rattacher de nouveau
                  </button>
                </td>
              </LigneStructure>
            ))}
          </Table>
        </>
      )}
    </>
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
  children: ReadonlyArray<ReactElement>
  structure: StructureDuReseauViewModel
}>
