'use client'
import { DataDrivenPropertyValueSpecification, LngLatBounds, Map, Popup, setWorkerUrl } from 'maplibre-gl'
import { ReactElement, useEffect, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'

import { decrireCanevas, LOCALE_CARTE_FR, nomAccessibleCarteFragilite } from './accessibiliteCarte'
import BoutonsZoom from './BoutonsZoom'
import Legend from './Legend'
import styles from './Map.module.css'
import { LienVersDonneesDeLaCarte } from '@/components/shared/ChiffresClesEnTableau/LienVersChiffresCles'
import {
  CommuneFragilite,
  COULEUR_DONNEE_NON_DISPONIBLE,
  DepartementFragilite,
} from '@/presenters/tableauDeBord/indicesPresenter'

const COULEUR_FOND_CLAIR = '#f5f5fe'
const COULEUR_FOND_SOMBRE = '#1b1b35'

// Worker MapLibre servi depuis public/ (copié par setup-maplibre.sh) : Turbopack ne sait pas l'émettre
// depuis node_modules et, sans worker, la carte ne charge aucune tuile.
setWorkerUrl('/maplibre/maplibre-gl-worker.mjs')

export default function Carte({ fragilite, territoire }: Props): ReactElement {
  const mapContainer = useRef<HTMLDivElement>(null)
  const map = useRef<Map | null>(null)
  const popup = useRef<null | Popup>(null)
  const annule = useRef(false)
  const [carteCreee, setCarteCreee] = useState(false)
  const [dezoomDesactive, setDezoomDesactive] = useState(true)

  function searchFeatures(): void {
    if (!map.current) {
      return
    }

    // Coordonnées approximatives du centre de chaque département
    // Le calcul par les features est trop complexe car elles ne se chargent pas à tous les niveaux de zoom
    const centresDepartements: Record<string, [number, number]> = {
      '01': [5.2, 46.2], // Ain
      '02': [3.6, 49.6], // Aisne
      '03': [3.2, 46.3], // Allier
      '04': [6.1, 44.1], // Alpes-de-Haute-Provence
      '05': [6.1, 44.7], // Hautes-Alpes
      '06': [7.2, 43.7], // Alpes-Maritimes
      '07': [4.6, 44.7], // Ardèche
      '08': [4.8, 49.6], // Ardennes
      '09': [1.6, 42.9], // Ariège
      10: [4.1, 48.3], // Aube
      11: [2.4, 43.2], // Aude
      12: [2.6, 44.3], // Aveyron
      13: [5.4, 43.3], // Bouches-du-Rhône
      14: [-0.4, 49.2], // Calvados
      15: [2.6, 45.0], // Cantal
      16: [0.2, 45.7], // Charente
      17: [-1.1, 45.7], // Charente-Maritime
      18: [2.4, 47.1], // Cher
      19: [1.6, 45.3], // Corrèze
      21: [4.9, 47.3], // Côte-d'Or
      22: [-2.8, 48.5], // Côtes-d'Armor
      23: [2.0, 46.0], // Creuse
      24: [0.7, 45.2], // Dordogne
      25: [6.4, 47.1], // Doubs
      26: [5.0, 44.8], // Drôme
      27: [1.1, 49.0], // Eure
      28: [1.4, 48.4], // Eure-et-Loir
      29: [-4.1, 48.2], // Finistère
      '2A': [9.0, 41.9], // Corse-du-Sud
      '2B': [9.2, 42.3], // Haute-Corse
      30: [4.4, 43.8], // Gard
      31: [1.4, 43.6], // Haute-Garonne
      32: [0.6, 43.6], // Gers
      33: [-0.6, 44.8], // Gironde
      34: [3.9, 43.6], // Hérault
      35: [-1.7, 48.1], // Ille-et-Vilaine
      36: [1.7, 46.8], // Indre
      37: [0.7, 47.2], // Indre-et-Loire
      38: [5.7, 45.2], // Isère
      39: [5.6, 46.7], // Jura
      40: [-0.9, 44.0], // Landes
      41: [1.6, 47.6], // Loir-et-Cher
      42: [4.1, 45.7], // Loire
      43: [3.9, 45.0], // Haute-Loire
      44: [-1.6, 47.2], // Loire-Atlantique
      45: [2.4, 47.9], // Loiret
      46: [1.6, 44.6], // Lot
      47: [0.6, 44.3], // Lot-et-Garonne
      48: [3.4, 44.5], // Lozère
      49: [-0.6, 47.5], // Maine-et-Loire
      50: [-1.4, 49.1], // Manche
      51: [4.0, 49.0], // Marne
      52: [5.4, 48.1], // Haute-Marne
      53: [-0.6, 48.1], // Mayenne
      54: [6.2, 48.7], // Meurthe-et-Moselle
      55: [5.4, 49.1], // Meuse
      56: [-3.0, 47.7], // Morbihan
      57: [6.7, 49.1], // Moselle
      58: [3.6, 47.0], // Nièvre
      59: [3.0, 50.6], // Nord
      60: [2.4, 49.4], // Oise
      61: [0.4, 48.6], // Orne
      62: [2.3, 50.5], // Pas-de-Calais
      63: [3.1, 45.7], // Puy-de-Dôme
      64: [-0.6, 43.3], // Pyrénées-Atlantiques
      65: [0.2, 43.0], // Hautes-Pyrénées
      66: [2.9, 42.5], // Pyrénées-Orientales
      67: [7.8, 48.6], // Bas-Rhin
      68: [7.3, 47.9], // Haut-Rhin
      69: [4.8, 45.8], // Rhône
      70: [6.0, 47.6], // Haute-Saône
      71: [4.8, 46.8], // Saône-et-Loire
      72: [0.2, 47.9], // Sarthe
      73: [6.4, 45.6], // Savoie
      74: [6.5, 46.0], // Haute-Savoie
      75: [2.4, 48.9], // Paris
      76: [1.1, 49.5], // Seine-Maritime
      77: [2.9, 48.6], // Seine-et-Marne
      78: [2.0, 48.8], // Yvelines
      79: [-0.3, 46.5], // Deux-Sèvres
      80: [2.3, 49.9], // Somme
      81: [2.2, 43.7], // Tarn
      82: [1.4, 44.0], // Tarn-et-Garonne
      83: [6.1, 43.4], // Var
      84: [5.2, 44.0], // Vaucluse
      85: [-1.5, 46.7], // Vendée
      86: [0.4, 46.6], // Vienne
      87: [1.3, 45.8], // Haute-Vienne
      88: [6.6, 48.2], // Vosges
      89: [3.6, 47.8], // Yonne
      90: [6.9, 47.6], // Territoire de Belfort
      91: [2.2, 48.6], // Essonne
      92: [2.2, 48.9], // Hauts-de-Seine
      93: [2.5, 48.9], // Seine-Saint-Denis
      94: [2.5, 48.8], // Val-de-Marne
      95: [2.3, 49.0], // Val-d'Oise
      971: [-61.6, 16.3], // Guadeloupe
      972: [-61.0, 14.6], // Martinique
      973: [-53.2, 3.9], // Guyane
      974: [55.5, -21.1], // La Réunion
      975: [-56.3, 46.8], // Saint-Pierre-et-Miquelon
      976: [45.2, -12.8], // Mayotte
      977: [-62.8, 17.9], // Saint-Barthélemy
      978: [-63.1, 18.1], // Saint-Martin
      988: [165.5, -20.9], // Nouvelle-Calédonie
    }

    let bounds: LngLatBounds
    if (territoire.type === 'departement') {
      const center = centresDepartements[territoire.code]

      // Calculer les bounds approximatifs
      // 1 degré de latitude ≈ 111 km, 1 degré de longitude ≈ 111 km * cos(latitude)
      const latDelta = 0.35 // ~50 km au nord et au sud
      const lngDelta = 0.35 / Math.cos((center[1] * Math.PI) / 180) // Ajuster pour la longitude

      bounds = new LngLatBounds(
        [center[0] - lngDelta, center[1] - latDelta],
        [center[0] + lngDelta, center[1] + latDelta]
      )
    } else {
      bounds = new LngLatBounds(
        [territoire.bbox.longitudeMin, territoire.bbox.latitudeMin],
        [territoire.bbox.longitudeMax, territoire.bbox.latitudeMax]
      )
    }
    // Centrer la carte sur les bounds sans animation
    map.current.fitBounds(bounds, {
      duration: 0,
      maxZoom: 10,
      padding: 50,
    })

    // Ajouter un padding de 120% aux bounds pour plus d'espace de navigation
    const padding = 1.2
    const sw = bounds.getSouthWest()
    const ne = bounds.getNorthEast()
    const latPadding = (ne.lat - sw.lat) * padding
    const lngPadding = (ne.lng - sw.lng) * padding

    const paddedBounds = new LngLatBounds(
      [sw.lng - lngPadding, sw.lat - latPadding],
      [ne.lng + lngPadding, ne.lat + latPadding]
    )

    map.current.setMaxBounds(paddedBounds)
  }

  function initializeLayers(): void {
    if (!map.current) {
      return
    }

    if (territoire.type === 'region') {
      // Pour une région, on colore les départements avec l'indice de fragilité départemental
      searchFeatures()
      return
    }

    // Ajouter une couche pour les communes avec l'indice de fragilité
    map.current.addLayer({
      filter: filtreCommunes(territoire),
      id: 'communes-layer',
      minzoom: 8,
      paint: {
        'fill-color': couleursParCode(fragilite),
        'fill-opacity': 0.7,
        'fill-outline-color': '#000000',
      },
      source: 'decoupage',
      'source-layer': 'communes',
      type: 'fill',
    })
    searchFeatures()
  }

  function checkSourceLoaded(): void {
    if (annule.current || !map.current) {
      return
    }

    if (map.current.isSourceLoaded('decoupage')) {
      initializeLayers()
    } else {
      setTimeout(checkSourceLoaded, 100)
    }
  }

  useEffect(() => {
    if (!mapContainer.current) {
      return undefined
    }

    annule.current = false

    // Vérifier le support WebGL2 (requis par maplibre-gl 6) avant d'initialiser la carte
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2')

    if (!gl) {
      // Afficher un message d'erreur dans le conteneur de la carte
      mapContainer.current.innerHTML =
        '<div class="fr-alert fr-alert--error fr-m-2w"><p>Votre navigateur ne supporte pas WebGL2, nécessaire pour afficher la carte. Veuillez activer WebGL2 ou utiliser un navigateur compatible.</p></div>'
      return undefined
    }

    const couleurFond =
      document.documentElement.getAttribute('data-fr-theme') === 'dark' ? COULEUR_FOND_SOMBRE : COULEUR_FOND_CLAIR

    map.current = new Map({
      attributionControl: false,
      container: mapContainer.current,
      // Le canvas est hors tabulation : plus de déplacement aux flèches (zoom par les boutons DSFR)
      keyboard: false,
      locale: LOCALE_CARTE_FR,
      maplibreLogo: false,
      maxZoom: 11,
      // Hors région, les communes colorées ne sont dans les tuiles qu'à partir du zoom 8 : en dessous, carte grise
      minZoom: territoire.type === 'region' ? 5 : 8,
      scrollZoom: false,
      style: creerStyleVide(couleurFond),
    })
    decrireCanevas(map.current, nomAccessibleCarteFragilite(territoire))
    setCarteCreee(true)

    // « Dézoomer » est désactivé dès que la carte est à son zoom minimal
    function majBoutonDezoom(): void {
      if (map.current) {
        setDezoomDesactive(map.current.getZoom() <= map.current.getMinZoom())
      }
    }
    map.current.on('zoomend', majBoutonDezoom)

    popup.current = new Popup({
      closeButton: false,
      closeOnClick: false,
    })

    map.current.on('load', () => {
      if (!mapContainer.current || !map.current) {
        return
      }

      const couleurActuelle =
        document.documentElement.getAttribute('data-fr-theme') === 'dark' ? COULEUR_FOND_SOMBRE : COULEUR_FOND_CLAIR
      map.current.setPaintProperty('background', 'background-color', couleurActuelle)

      map.current.addSource('decoupage', {
        tiles: ['https://openmaptiles.geo.data.gouv.fr/data/decoupage-administratif/{z}/{x}/{y}.pbf'],
        type: 'vector',
      })

      // Ajouter une couche de fond pour le territoire (département(s) ou EPCI)
      map.current.addLayer({
        filter: filtreFond(territoire),
        id: 'departement-layer',
        paint: {
          'fill-color': territoire.type === 'region' ? couleursParCode(fragilite) : '#f0f0f0',
          'fill-opacity': territoire.type === 'region' ? 0.7 : 1,
          'fill-outline-color': '#000000',
        },
        source: 'decoupage',
        'source-layer': territoire.type === 'epci' ? 'epcis' : 'departements',
        type: 'fill',
      })

      checkSourceLoaded()
      majBoutonDezoom()
    })

    const layerSurvol = territoire.type === 'region' ? 'departement-layer' : 'communes-layer'

    map.current.on('mousemove', layerSurvol, (event) => {
      if (event.features && event.features.length > 0 && map.current) {
        const canvas = map.current.getCanvas()
        canvas.style.cursor = 'pointer'

        const feature = event.features[0]
        const coordinates = event.lngLat
        const zone = fragilite.find((zone) => codeDeZone(zone) === feature.properties.code)

        if (popup.current) {
          popup.current
            .setLngLat(coordinates)
            .setHTML(
              `
              <div class="fr-text--lg">
                <div class="fr-text--bold fr-mb-1w">${feature.properties.nom}</div>
                ${zone ? `<div class="color-blue-france">Indice : ${libelleIndice(zone)}</div>` : ''}
              </div>
            `
            )
            .addTo(map.current)
        }
      }
    })

    map.current.on('mouseleave', layerSurvol, () => {
      if (map.current) {
        const canvas = map.current.getCanvas()
        canvas.style.cursor = ''
      }
      if (popup.current) {
        popup.current.remove()
      }
    })

    const observer = new MutationObserver(() => {
      if (!map.current?.isStyleLoaded()) {
        return
      }
      const nouvelleCouleur =
        document.documentElement.getAttribute('data-fr-theme') === 'dark' ? COULEUR_FOND_SOMBRE : COULEUR_FOND_CLAIR
      map.current.setPaintProperty('background', 'background-color', nouvelleCouleur)
    })
    observer.observe(document.documentElement, { attributeFilter: ['data-fr-theme'] })

    return (): void => {
      annule.current = true
      setCarteCreee(false)
      observer.disconnect()
      if (map.current) {
        map.current.remove()
      }
    }
  }, [territoire, fragilite])

  return (
    <>
      {/* Hauteur minimale : les communes ne sont dans les tuiles qu'à partir du zoom 8, atteint au cadrage
          d'un département à partir d'environ 500 px de haut. La légende est sous la carte, pas dessus. */}
      {/* Les boutons de zoom, posés sur la carte, précèdent le canvas dans le DOM : le lien vers les données de la
          carte en tableau le suit immédiatement (RGAA 1.1). */}
      <div
        className={styles.mapWrapper}
        data-testid="carte-wrapper"
        style={{ flex: 1, height: 'auto', minHeight: '34rem' }}
      >
        {carteCreee ? (
          <BoutonsZoom
            dezoomDesactive={dezoomDesactive}
            onDezoomer={() => {
              map.current?.zoomOut()
            }}
            onZoomer={() => {
              map.current?.zoomIn()
            }}
          />
        ) : null}
        <div className={styles.mapContainer} data-testid="carte-container" ref={mapContainer} />
      </div>
      <LienVersDonneesDeLaCarte />
      <div data-testid="legend-wrapper">
        <Legend />
      </div>
    </>
  )
}

export type BboxCarte = Readonly<{
  latitudeMax: number
  latitudeMin: number
  longitudeMax: number
  longitudeMin: number
}>

export type TerritoireCarte =
  | Readonly<{ bbox: BboxCarte; code: string; codesInsee: ReadonlyArray<string>; nom: string; type: 'epci' }>
  | Readonly<{ bbox: BboxCarte; codesDepartement: ReadonlyArray<string>; nom: string; type: 'region' }>
  | Readonly<{ code: string; type: 'departement' }>

type Props = Readonly<{
  fragilite: ReadonlyArray<CommuneFragilite | DepartementFragilite>
  territoire: TerritoireCarte
}>

function codeDeZone(zone: CommuneFragilite | DepartementFragilite): string {
  return 'codeInsee' in zone ? zone.codeInsee : zone.codeDepartement
}

function libelleIndice(zone: CommuneFragilite | DepartementFragilite): string {
  const indice = 'indice' in zone ? zone.indice : zone.score
  return indice === null ? zone.indiceAffiche : `${zone.indiceAffiche}/10`
}

function couleursParCode(
  fragilite: ReadonlyArray<CommuneFragilite | DepartementFragilite>
): DataDrivenPropertyValueSpecification<string> {
  return [
    'match',
    ['get', 'code'],
    ...fragilite.flatMap((zone) => [codeDeZone(zone), zone.couleur]),
    COULEUR_DONNEE_NON_DISPONIBLE,
  ] as unknown as DataDrivenPropertyValueSpecification<string>
}

function filtreCommunes(
  territoire: Exclude<TerritoireCarte, Readonly<{ type: 'region' }>>
): ['==', string, string] | ['in', string, ...Array<string>] {
  switch (territoire.type) {
    case 'departement':
      return ['==', 'departement', territoire.code]
    case 'epci':
      return ['in', 'code', ...territoire.codesInsee]
  }
}

function filtreFond(territoire: TerritoireCarte): ['==', string, string] | ['in', string, ...Array<string>] {
  switch (territoire.type) {
    case 'departement':
      return ['==', 'code', territoire.code]
    case 'epci':
      return ['==', 'code', territoire.code]
    case 'region':
      return ['in', 'code', ...territoire.codesDepartement]
  }
}

function creerStyleVide(couleurFond: string) {
  return {
    glyphs: 'https://openmaptiles.geo.data.gouv.fr/fonts/{fontstack}/{range}.pbf',
    layers: [
      {
        id: 'background',
        paint: {
          'background-color': couleurFond,
        },
        type: 'background' as const,
      },
    ],
    sources: {},
    version: 8 as const,
  }
}
