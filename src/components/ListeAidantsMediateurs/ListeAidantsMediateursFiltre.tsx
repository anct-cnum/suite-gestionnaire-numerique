'use client'

import { ReactElement, useEffect, useId, useState } from 'react'

import FiltrerParZonesGeographiques from '../MesUtilisateurs/FiltrerParZonesGeographiques'
import CheckboxGroup from '../shared/CheckboxGroup/CheckboxGroup'
import { TypologieRole } from '@/domain/Role'
import { cleGeographiqueParType, territoireDepuisCodes } from '@/presenters/rechercheTerritoiresPresenter'

export default function ListeAidantsMediateursFiltre({
  closeDrawer,
  currentFilters,
  id,
  onFilterAction,
  onResetAction,
  utilisateurRole,
}: Props): ReactElement {
  const toggleId = useId()
  const [selectedAnciens, setSelectedAnciens] = useState(false)
  const [selectedZone, setSelectedZone] = useState(territoireDepuisCodes(currentFilters))
  const [cleReinitialisation, setCleReinitialisation] = useState(0)
  const [selectedRoles, setSelectedRoles] = useState<Array<string>>([])
  const [selectedHabilitations, setSelectedHabilitations] = useState<Array<string>>([])
  const [selectedFormations, setSelectedFormations] = useState<Array<string>>([])
  // Gestionnaire de groupement : territoires de son périmètre, recoupés avec lui côté serveur (#2372 RG8).
  const peutFiltrerGeographiquement =
    utilisateurRole === 'Administrateur dispositif' ||
    utilisateurRole === 'Gestionnaire région' ||
    utilisateurRole === 'Gestionnaire groupement'

  // Synchroniser l'état du filtre avec les filtres actuels
  useEffect(() => {
    setSelectedAnciens(currentFilters.anciens)
    setSelectedRoles(currentFilters.roles.filter(Boolean))
    setSelectedHabilitations(currentFilters.habilitations.filter(Boolean))
    setSelectedFormations(currentFilters.formations.filter(Boolean))
    setSelectedZone(territoireDepuisCodes(currentFilters))
  }, [currentFilters])

  function reinitialiser(): void {
    setCleReinitialisation((cle) => cle + 1)
    setSelectedAnciens(false)
    setSelectedZone(null)
    setSelectedRoles([])
    setSelectedHabilitations([])
    setSelectedFormations([])
    onResetAction()
    closeDrawer()
  }

  function appliquerFiltre(): void {
    const params = new URLSearchParams()

    // Filtre anciens
    if (selectedAnciens) {
      params.set('anciens', 'true')
    }

    // Filtre géographique - administrateurs (France entière) et gestionnaires région (leur région)
    if (peutFiltrerGeographiquement && selectedZone) {
      params.set(cleGeographiqueParType[selectedZone.type], selectedZone.code)
    }

    // Filtres rôles
    if (selectedRoles.length > 0) {
      params.set('roles', selectedRoles.join(','))
    }

    // Filtres habilitations
    if (selectedHabilitations.length > 0) {
      params.set('habilitations', selectedHabilitations.join(','))
    }

    // Filtres formations
    if (selectedFormations.length > 0) {
      params.set('formations', selectedFormations.join(','))
    }

    onFilterAction(params)
    closeDrawer()
  }

  return (
    <div className="sidepanel__content">
      <div className="fr-toggle fr-mb-3w">
        <input
          checked={selectedAnciens}
          className="fr-toggle__input"
          id={toggleId}
          name="anciens"
          onChange={(event) => {
            setSelectedAnciens(event.target.checked)
          }}
          type="checkbox"
        />
        <label className="fr-toggle__label" htmlFor={toggleId}>
          Afficher les anciens aidants et médiateurs
        </label>
      </div>

      {peutFiltrerGeographiquement && (
        <>
          <FiltrerParZonesGeographiques
            key={cleReinitialisation}
            onSelectionner={setSelectedZone}
            source={utilisateurRole === 'Administrateur dispositif' ? 'complet' : 'perimetre'}
            valeurInitiale={selectedZone}
          />

          <hr className="fr-hr" />
        </>
      )}

      <CheckboxGroup
        legend="Par rôle"
        name="roles"
        onChange={setSelectedRoles}
        options={[
          { label: 'Médiateur', value: 'Médiateur' },
          { label: 'Coordinateur', value: 'Coordinateur' },
          { label: 'Aidant', value: 'Aidant' },
        ]}
        selectedValues={selectedRoles}
      />

      <CheckboxGroup
        legend="Par habilitation/labellisation"
        name="habilitations"
        onChange={setSelectedHabilitations}
        options={[
          { label: 'Conseiller numérique', value: 'Conseiller numérique' },
          { label: 'Aidants Connect', value: 'Aidants Connect' },
          { label: 'Sans habilitation/labellisation', value: 'Sans habilitation/labellisation' },
        ]}
        selectedValues={selectedHabilitations}
      />

      <CheckboxGroup
        legend="Par formation"
        name="formations"
        onChange={setSelectedFormations}
        options={[
          { label: 'PIX', value: 'PIX' },
          { label: 'REMN', value: 'REMN' },
          { label: 'CCP1', value: 'CCP1' },
          { label: 'Sans formation', value: 'Sans formation' },
        ]}
        selectedValues={selectedFormations}
      />

      <div className="fr-btns-group fr-mt-3w">
        <button aria-controls={id} className="fr-btn" onClick={appliquerFiltre} type="button">
          Afficher
        </button>
        <button className="fr-btn fr-btn--secondary" onClick={reinitialiser} type="button">
          Réinitialiser
        </button>
      </div>
    </div>
  )
}

type Props = Readonly<{
  closeDrawer(): void
  currentFilters: {
    anciens: boolean
    codeDepartement: null | string
    codeEpci: null | string
    codeRegion: null | string
    formations: Array<string>
    habilitations: Array<string>
    roles: Array<string>
  }
  id: string
  onFilterAction(params: URLSearchParams): void
  onResetAction(): void
  utilisateurRole: TypologieRole
}>
