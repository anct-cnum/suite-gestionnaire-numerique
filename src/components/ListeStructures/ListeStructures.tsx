'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ReactElement, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'

import AjouterUneStructureAuReseau from './AjouterUneStructureAuReseau'
import DetacherUneStructureDuReseau, { IssueDuDetachement } from './DetacherUneStructureDuReseau'
import ListeStructuresFiltre from './ListeStructuresFiltre'
import BarreRecherche from '../shared/BarreRecherche/BarreRecherche'
import Drawer from '../shared/Drawer/Drawer'
import { Notification } from '../shared/Notification/Notification'
import PageTitle from '../shared/PageTitle/PageTitle'
import Pagination from '../shared/Pagination/Pagination'
import SpinnerSimple from '../shared/Spinner/SpinnerSimple'
import Table from '../shared/Table/Table'
import TitleIcon from '../shared/TitleIcon/TitleIcon'
import DrawerTitle from '@/components/shared/DrawerTitle/DrawerTitle'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import { TypologieRole } from '@/domain/Role'
import { useNavigationLoading } from '@/hooks/useNavigationLoading'
import {
  ConventionConseillerNumerique,
  ListeStructuresViewModel,
  StructureListeViewModel,
} from '@/presenters/listeStructuresPresenter'
import { formaterEnNombreFrancais } from '@/presenters/shared/number'
import {
  buildURLSearchParamsFromStructuresFilters,
  getActiveStructuresFilters,
  removeStructuresFilterFromParams,
} from '@/shared/filtresListeStructuresUtils'

export default function ListeStructures({
  estScopeNational,
  libelleTerritoireRestreint,
  reseau,
  searchParams,
  utilisateurRole,
  viewModel,
}: Props): ReactElement {
  const isPageLoading = useNavigationLoading()
  const router = useRouter()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isFilterLoading, setIsFilterLoading] = useState(false)
  const drawerId = 'drawerFiltreStructures'
  const labelId = useId()
  // Espace d'un grand réseau (#2442, #2444) : ajout d'une structure et détachement
  const drawerAjoutId = 'drawer-ajouter-structure-reseau'
  const drawerAjoutLabelId = useId()
  const drawerAjout = useRef<HTMLDialogElement>(null)
  const champDeRecherche = useRef<HTMLInputElement>(null)
  const [isAjoutOuvert, setIsAjoutOuvert] = useState(false)
  // Change à chaque ouverture : le drawer repart vide, la saisie précédente est perdue (#2442, RG11)
  const [ouvertureAjout, setOuvertureAjout] = useState(0)
  const modaleDetacherId = 'modale-detacher-structure-reseau'
  const [structureADetacher, setStructureADetacher] = useState<null | StructureListeViewModel>(null)
  const [isDetachementOuvert, setIsDetachementOuvert] = useState(false)
  const boutonsDetacher = useRef(new Map<number, HTMLButtonElement>())
  const titre = useRef<HTMLHeadingElement>(null)
  // Focus à replacer une fois la ligne retirée de la liste (#2444) : bouton « Détacher » d'une ligne voisine, ou titre
  const focusApresRetrait = useRef<null | Readonly<{ cible: null | number; structureRetiree: number }>>(null)

  const normalizedSearchParams = useMemo(
    () => (searchParams instanceof URLSearchParams ? searchParams : new URLSearchParams(searchParams)),
    [searchParams]
  )

  // Réinitialiser le loading quand la page se charge
  useEffect(() => {
    setIsFilterLoading(false)
  }, [viewModel])

  useEffect(() => {
    const retrait = focusApresRetrait.current
    if (retrait === null || 'type' in viewModel) {
      return
    }
    if (viewModel.structures.some((structure) => structure.id === retrait.structureRetiree)) {
      return
    }
    focusApresRetrait.current = null
    const bouton = retrait.cible === null ? undefined : boutonsDetacher.current.get(retrait.cible)
    if (bouton === undefined) {
      titre.current?.focus()
    } else {
      bouton.focus()
    }
  }, [viewModel])

  // À l'ouverture du drawer d'ajout, le focus va dans le champ de recherche (#2442), une fois le drawer affiché et le
  // focus placé par le DSFR sur son premier élément (Fermer). L'écouteur suit le drawer lui-même : la page peut
  // recevoir le réseau après son affichage (super administrateur qui change de rôle), sans drawer au montage.
  const brancherLeDrawerAjout = useCallback((drawer: HTMLDialogElement | null) => {
    drawerAjout.current = drawer
    if (drawer === null) {
      return undefined
    }
    function focaliserLeChamp(): void {
      requestAnimationFrame(() => {
        champDeRecherche.current?.focus()
      })
    }
    drawer.addEventListener('dsfr.disclose', focaliserLeChamp)
    return (): void => {
      drawer.removeEventListener('dsfr.disclose', focaliserLeChamp)
      drawerAjout.current = null
    }
  }, [])

  if ('type' in viewModel) {
    return (
      <div className="fr-alert fr-alert--error">
        <p>{viewModel.message}</p>
      </div>
    )
  }

  const filtresActifs = getActiveStructuresFilters(normalizedSearchParams)

  function onFilter(params: URLSearchParams): void {
    setIsDrawerOpen(false)
    setIsFilterLoading(true)

    const convertedParams = buildURLSearchParamsFromStructuresFilters(params)

    // Conserver la recherche, indépendante des filtres du drawer
    const recherche = normalizedSearchParams.get('recherche')
    if (recherche !== null && recherche !== '') {
      convertedParams.set('recherche', recherche)
    }

    naviguer(convertedParams)
  }

  function onReset(): void {
    setIsFilterLoading(true)
    router.push('/liste-structures')
  }

  // Recherche par nom ou SIRET : pilotée par l'URL, cumulable avec les filtres, remet à la page 1
  function rechercher(valeur: string): void {
    setIsFilterLoading(true)
    const params = new URLSearchParams(normalizedSearchParams)
    params.delete('page')
    if (valeur === '') {
      params.delete('recherche')
    } else {
      params.set('recherche', valeur)
    }
    naviguer(params)
  }

  function handleExportCSV(): void {
    const exportParams = new URLSearchParams()
    for (const cle of ['codeRegion', 'codeDepartement', 'labellisation', 'recherche']) {
      const valeur = normalizedSearchParams.get(cle)
      if (valeur !== null && valeur !== '') {
        exportParams.set(cle, valeur)
      }
    }
    window.open(`/api/export/structures-csv?${exportParams.toString()}`, '_blank')
  }

  function supprimerFiltre(paramKey: string): void {
    setIsFilterLoading(true)
    naviguer(removeStructuresFilterFromParams(normalizedSearchParams, paramKey))
  }

  function naviguer(params: URLSearchParams): void {
    const query = params.toString()
    router.push(query === '' ? '/liste-structures' : `/liste-structures?${query}`)
  }

  function ouvrirAjout(): void {
    setOuvertureAjout((ouverture) => ouverture + 1)
    setIsAjoutOuvert(true)
  }

  // Le focus revient au bouton « Ajouter une structure », comme à la fermeture par le bouton Fermer
  function fermerAjout(): void {
    window.dsfr(drawerAjout.current).modal.conceal(false, false)
    setIsAjoutOuvert(false)
  }

  function terminerAjout(nom: string): void {
    fermerAjout()
    Notification('success', { description: 'a été ajoutée à votre réseau.', title: `${nom} ` })
    router.refresh()
  }

  function ouvrirDetachement(structure: StructureListeViewModel): void {
    setStructureADetacher(structure)
    setIsDetachementOuvert(true)
  }

  function terminerDetachement(issue: IssueDuDetachement, structures: ReadonlyArray<StructureListeViewModel>): void {
    setIsDetachementOuvert(false)
    if (issue.statut === 'refusee' || structureADetacher === null) {
      // Ex. structure déjà détachée par un autre gestionnaire : la liste montre l'état réel (#2444, RG10)
      Notification('error', { description: issue.statut === 'refusee' ? issue.message : '', title: 'Erreur : ' })
      router.refresh()
      return
    }
    Notification('success', { description: 'a été retirée de votre réseau.', title: `${structureADetacher.nom} ` })
    focusApresRetrait.current = {
      cible: idDeLaVoisine(structures, structureADetacher.id),
      structureRetiree: structureADetacher.id,
    }
    const page = Number(normalizedSearchParams.get('page') ?? '1')
    // Dernière structure de la page : la page précédente s'affiche (#2444, RG8)
    if (structures.length === 1 && page > 1) {
      const params = new URLSearchParams(normalizedSearchParams)
      params.set('page', String(page - 1))
      naviguer(params)
    } else {
      router.refresh()
    }
  }

  return (
    <>
      <div className="fr-grid-row fr-grid-row--middle fr-mt-5w fr-mb-3w">
        <div className="fr-col-auto">
          <PageTitle margin="fr-m-0" ref={titre}>
            <TitleIcon icon="building-line" />
            {reseau === undefined ? 'Structures' : 'Structures de mon réseau'}
          </PageTitle>
        </div>
        <div className="fr-col-auto fr-ml-auto">
          {/* Groupe aligné à droite : le DSFR impose inline-reverse et l'ordre DOM inversé (Filtrer avant Exporter) */}
          <ul className="fr-btns-group fr-btns-group--inline-sm fr-btns-group--inline-reverse fr-btns-group--right fr-btns-group--icon-left fr-my-0 fr-ml-0 fr-mr-n1w">
            {reseau === undefined ? null : (
              <li>
                <button
                  aria-controls={drawerAjoutId}
                  className="fr-btn"
                  data-fr-opened="false"
                  onClick={ouvrirAjout}
                  type="button"
                >
                  Ajouter une structure
                </button>
              </li>
            )}
            <li>
              <button
                aria-controls={drawerId}
                className="fr-btn fr-btn--secondary fr-fi-filter-line"
                data-fr-opened="false"
                onClick={() => {
                  setIsDrawerOpen(true)
                }}
                type="button"
              >
                Filtrer
              </button>
            </li>
            <li>
              <button className="fr-btn fr-btn--secondary fr-fi-download-line" onClick={handleExportCSV} type="button">
                Exporter
              </button>
            </li>
          </ul>
        </div>
      </div>

      {filtresActifs.length > 0 ? (
        <div className="fr-mb-2w">
          <div className="fr-grid-row fr-grid-row--gutters">
            {filtresActifs.map((filtre) => (
              <div className="fr-col-auto" key={`${filtre.paramKey}-${filtre.paramValue}`}>
                <button
                  aria-label={`Retirer le filtre ${filtre.label}`}
                  className="fr-tag fr-icon-close-line fr-tag--icon-left"
                  onClick={() => {
                    supprimerFiltre(filtre.paramKey)
                  }}
                  type="button"
                >
                  {filtre.label}
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {isPageLoading || isFilterLoading ? (
        <div
          style={{
            alignItems: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.8)',
            bottom: 0,
            display: 'flex',
            justifyContent: 'center',
            left: 0,
            position: 'fixed',
            right: 0,
            top: 0,
            zIndex: 9999,
          }}
        >
          <SpinnerSimple size="large" text="Chargement..." />
        </div>
      ) : null}

      <section aria-label="Indicateurs des structures" className="fr-pb-3w">
        <div className="fr-container-fluid">
          <div className="fr-grid-row fr-grid-row--gutters">
            {carteIndicateur(
              formaterEnNombreFrancais(viewModel.totalHabiliteesAidantsConnect),
              'Structures habilitées Aidants Connect',
              `Sur ${formaterEnNombreFrancais(viewModel.totalStructures)} structures`
            )}
            {carteIndicateur(
              formaterEnNombreFrancais(viewModel.totalAvecConventionConseillerNumerique),
              'Structures avec convention conseiller numérique',
              `Sur ${formaterEnNombreFrancais(viewModel.totalStructures)} structures`
            )}
          </div>
        </div>
      </section>

      <div className="fr-grid-row fr-mt-2w fr-mb-2w">
        <div className="fr-col-12 fr-col-md-4">
          <BarreRecherche
            label="Rechercher une structure"
            rechercher={rechercher}
            valeurInitiale={normalizedSearchParams.get('recherche') ?? ''}
          />
        </div>
      </div>

      {viewModel.structures.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--blue-france-975-75)',
            borderRadius: '1rem',
            padding: '3rem',
            textAlign: 'center',
          }}
        >
          <p className="fr-text--md fr-text--bold fr-mb-0">
            {reseau !== undefined &&
            filtresActifs.length === 0 &&
            (normalizedSearchParams.get('recherche') ?? '') === ''
              ? 'Aucune structure dans votre réseau.'
              : 'Aucune structure ne correspond à votre recherche.'}
          </p>
        </div>
      ) : (
        <Table
          enTetes={[
            'Lieu',
            'Adresse',
            'N° de SIRET',
            'Ressource humaine',
            'Conseiller numérique',
            'Aidants Connect',
            '',
          ]}
          multiline={true}
          titre="Structures"
        >
          {viewModel.structures.map((structure) => (
            <StructureRow
              boutonDetacher={
                reseau === undefined ? null : (
                  <button
                    aria-controls={modaleDetacherId}
                    aria-label={`Détacher ${structure.nom}`}
                    className="fr-btn fr-btn--secondary fr-btn--sm fr-mr-1w"
                    data-fr-opened="false"
                    onClick={() => {
                      ouvrirDetachement(structure)
                    }}
                    ref={(bouton) => {
                      if (bouton === null) {
                        boutonsDetacher.current.delete(structure.id)
                      } else {
                        boutonsDetacher.current.set(structure.id, bouton)
                      }
                    }}
                    type="button"
                  >
                    Détacher
                  </button>
                )
              }
              key={structure.id}
              structure={structure}
            />
          ))}
        </Table>
      )}

      {viewModel.displayPagination ? (
        <div className="fr-grid-row fr-grid-row--center fr-mt-3w">
          <Pagination pathname="/liste-structures" totalUtilisateurs={viewModel.total} />
        </div>
      ) : null}

      <Drawer
        boutonFermeture="Fermer les filtres"
        closeDrawer={() => {
          setIsDrawerOpen(false)
        }}
        id={drawerId}
        isFixedWidth={false}
        isOpen={isDrawerOpen}
        labelId={labelId}
      >
        <DrawerTitle id={labelId}>
          <TitleIcon icon="filter-line" />
          <br />
          Filtrer les structures
        </DrawerTitle>
        <ListeStructuresFiltre
          closeDrawer={() => {
            setIsDrawerOpen(false)
          }}
          currentFilters={{
            codeDepartement: normalizedSearchParams.get('codeDepartement'),
            codeEpci: normalizedSearchParams.get('codeEpci'),
            codeRegion: normalizedSearchParams.get('codeRegion'),
            labellisation: normalizedSearchParams.get('labellisation'),
          }}
          estScopeNational={estScopeNational}
          id={drawerId}
          libelleTerritoireRestreint={libelleTerritoireRestreint}
          onFilterAction={onFilter}
          onResetAction={onReset}
          utilisateurRole={utilisateurRole}
        />
      </Drawer>

      {reseau === undefined ? null : (
        <>
          <Drawer
            boutonFermeture="Fermer la fenêtre d’ajout de structure"
            closeDrawer={() => {
              setIsAjoutOuvert(false)
            }}
            id={drawerAjoutId}
            isFixedWidth={false}
            isOpen={isAjoutOuvert}
            labelId={drawerAjoutLabelId}
            ref={brancherLeDrawerAjout}
          >
            <AjouterUneStructureAuReseau
              groupementId={reseau.groupementId}
              key={ouvertureAjout}
              labelId={drawerAjoutLabelId}
              onAjoutee={terminerAjout}
              onFermer={fermerAjout}
              refChamp={champDeRecherche}
            />
          </Drawer>
          <DetacherUneStructureDuReseau
            fermer={() => {
              setIsDetachementOuvert(false)
            }}
            groupementId={reseau.groupementId}
            id={modaleDetacherId}
            isOpen={isDetachementOuvert}
            onTermine={(issue) => {
              terminerDetachement(issue, viewModel.structures)
            }}
            structure={structureADetacher}
          />
        </>
      )}
    </>
  )
}

// Ligne qui prend la place d'une ligne retirée : la suivante, sinon la précédente, sinon aucune.
function idDeLaVoisine(structures: ReadonlyArray<StructureListeViewModel>, idRetiree: number): null | number {
  const index = structures.findIndex((structure) => structure.id === idRetiree)
  if (index + 1 < structures.length) {
    return structures[index + 1].id
  }
  return index > 0 ? structures[index - 1].id : null
}

function adressePostale(structure: StructureListeViewModel): string {
  return [structure.adresseComplete, structure.codePostalCommune].filter(Boolean).join(' ').trim()
}

function carteIndicateur(
  indicateur: string,
  description: string,
  legende: string,
  extraClassName?: string
): ReactElement {
  const className = extraClassName ? `fr-col-12 fr-col-md-4 ${extraClassName}` : 'fr-col-12 fr-col-md-4'

  return (
    <div className={className} style={{ height: '7rem' }}>
      <div
        className="fr-background-alt--blue-france fr-p-2w"
        style={{ borderRadius: '1rem', gap: '1rem', height: '7rem' }}
      >
        <div className="fr-h5 fr-text-title--blue-france fr-m-0">{indicateur}</div>
        <div className="fr-text--sm fr-text-title--blue-france fr-text--bold fr-m-0">{description}</div>
        <div className="fr-text--sm fr-text-title--blue-france fr-m-0">{legende}</div>
      </div>
    </div>
  )
}

function tagConventionConseillerNumerique(convention: ConventionConseillerNumerique | null): null | ReactElement {
  if (convention === 'en-cours') {
    return <span className="fr-badge fr-badge--success fr-badge--no-icon fr-badge--sm">Convention en cours</span>
  }
  if (convention === 'expiree') {
    return <span className="fr-badge fr-badge--info fr-badge--no-icon fr-badge--sm">Convention expirée</span>
  }
  return null
}

function StructureRow({
  boutonDetacher,
  structure,
}: Readonly<{ boutonDetacher: null | ReactElement; structure: StructureListeViewModel }>): ReactElement {
  return (
    <tr style={{ height: '4rem' }}>
      <td>
        <div className="fr-text--bold">{structure.nom}</div>
        <div
          className="fr-text--sm fr-text-mention--grey fr-mb-0 fr-grid-row fr-grid-row--middle"
          style={{ gap: '0.5rem' }}
        >
          <span>{structure.typologie === '' ? '-' : structure.typologie}</span>
          {structure.estMembreFne ? (
            <span
              className="fr-badge fr-badge--no-icon fr-badge--sm"
              style={{
                backgroundColor: 'var(--background-contrast-info)',
                color: 'var(--text-action-high-blue-france)',
              }}
            >
              FNE
            </span>
          ) : null}
        </div>
      </td>
      <td>
        <div className="fr-grid-row fr-grid-row--middle" style={{ flexWrap: 'nowrap' }}>
          <div>
            <div className="fr-text--bold">
              {structure.codePostalCommune === '' ? '-' : structure.codePostalCommune}
            </div>
            <div className="fr-text--sm fr-text-mention--grey fr-mb-0">{structure.adresseComplete}</div>
          </div>
          {adressePostale(structure) === '' ? null : (
            <button
              className="fr-btn fr-btn--sm fr-btn--tertiary-no-outline fr-icon-clipboard-line fr-ml-1v"
              onClick={() => {
                void navigator.clipboard.writeText(adressePostale(structure)).then(() => {
                  Notification('success', { description: adressePostale(structure), title: 'Copié : ' })
                })
              }}
              title={`Copier l'adresse ${adressePostale(structure)}`}
              type="button"
            >
              <span className="fr-sr-only">
                {"Copier l'adresse "}
                {adressePostale(structure)}
              </span>
            </button>
          )}
        </div>
      </td>
      <td>
        {structure.lienAnnuaireEntreprises === '' ? (
          <span>-</span>
        ) : (
          <a
            href={structure.lienAnnuaireEntreprises}
            rel="external noopener noreferrer"
            target="_blank"
            title={`SIRET de ${structure.nom} sur l'Annuaire des Entreprises - nouvelle fenêtre`}
          >
            {structure.siret}
          </a>
        )}
      </td>
      <td className="fr-cell--center">
        {structure.nombreRessourcesHumaines > 0 ? (
          <Link className="fr-link fr-text--md" href={`${structure.lienFiche}#aidants`}>
            {structure.nombreRessourcesHumaines}
          </Link>
        ) : (
          <span className="fr-text-mention--grey">0</span>
        )}
      </td>
      <td className="fr-col--md">{tagConventionConseillerNumerique(structure.conventionConseillerNumerique)}</td>
      <td className="fr-col--md">
        {structure.estHabiliteeAidantsConnect ? (
          <span className="fr-badge fr-badge--success fr-badge--no-icon fr-badge--sm">Habilitée</span>
        ) : null}
      </td>
      <td className="fr-cell--center" style={{ whiteSpace: 'nowrap' }}>
        {boutonDetacher}
        <Link
          className="fr-btn fr-btn--tertiary fr-btn--sm fr-icon-eye-line"
          href={structure.lienFiche}
          title={`Voir la structure ${structure.nom}`}
        >
          <span className="fr-sr-only">Voir la structure {structure.nom}</span>
        </Link>
      </td>
    </tr>
  )
}

type Props = Readonly<{
  estScopeNational: boolean
  libelleTerritoireRestreint: string
  // Gestionnaire d'un grand réseau : il ajoute des structures à son réseau et les en détache (#2442, #2444)
  reseau?: Readonly<{ groupementId: number }>
  searchParams: Array<[string, string]> | URLSearchParams
  utilisateurRole: TypologieRole
  viewModel: ErrorViewModel | ListeStructuresViewModel
}>
