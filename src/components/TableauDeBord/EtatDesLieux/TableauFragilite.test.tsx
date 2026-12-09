import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import TableauFragilite from './TableauFragilite'
import { indiceFragilitePresenter, lignesTableauFragilite } from '@/presenters/tableauDeBord/indicesPresenter'

describe('tableau de l’indice de fragilité numérique', () => {
  beforeEach(() => {
    // La légende du tableau observe sa taille (#2418) : jsdom n'a pas de ResizeObserver
    vi.stubGlobal(
      'ResizeObserver',
      class {
        disconnect = vi.fn<() => void>()
        observe = vi.fn<() => void>()
        unobserve = vi.fn<() => void>()
      }
    )
  })

  it('affiche la synthèse par classe, un titre visible et une ligne par territoire, territoire en en-tête de ligne', () => {
    // WHEN
    afficherLeTableau([
      { codeInsee: '69456', ifn: 7.08, nom: 'Belleville-en-Beaujolais' },
      { codeInsee: '69123', ifn: null, nom: 'Lyon' },
    ])

    // THEN
    expect(screen.getByText(/^2 communes/).textContent).toBe(
      '2 communes : 1 en risque assez fort, 1 sans donnée disponible.'
    )
    const tableau = screen.getByRole('table', { name: 'Indice de fragilité numérique par commune' })
    const [entete, ...lignes] = within(tableau).getAllByRole('row')
    expect(
      within(entete)
        .getAllByRole('columnheader')
        .map((cellule) => cellule.textContent)
    ).toStrictEqual(['CommuneTrier par commune de Z à A', 'Indice (sur 10)Trier par indice croissant', 'Classe'])
    expect(within(lignes[0]).getByRole('rowheader').textContent).toBe('Belleville-en-Beaujolais')
    expect(
      within(lignes[0])
        .getAllByRole('cell')
        .map((cellule) => cellule.textContent)
    ).toStrictEqual(['7,1', ' Risque assez fort'])
    expect(within(lignes[1]).getByRole('rowheader').textContent).toBe('Lyon')
    expect(
      within(lignes[1])
        .getAllByRole('cell')
        .map((cellule) => cellule.textContent)
    ).toStrictEqual(['non disponible', ' non disponible'])
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('affiche « non disponible » dans la colonne Classe quand les données ont été sérialisées du serveur au client', () => {
    // GIVEN
    const communes = structuredClone(indiceFragilitePresenter([{ codeInsee: '69123', ifn: null, nom: 'Lyon' }]))

    // WHEN
    render(
      <TableauFragilite
        lignes={lignesTableauFragilite(communes)}
        nomColonneTerritoire="Commune"
        titre="Indice de fragilité numérique par commune"
      />
    )

    // THEN
    expect(screen.getAllByRole('cell').map((cellule) => cellule.textContent)).toStrictEqual([
      'non disponible',
      ' non disponible',
    ])
  })

  it('trie par commune puis par indice croissant et décroissant, en l’annonçant sur l’en-tête de colonne', async () => {
    // GIVEN
    afficherLeTableau([
      { codeInsee: '69001', ifn: 5, nom: 'Affoux' },
      { codeInsee: '69456', ifn: 9, nom: 'Belleville-en-Beaujolais' },
      { codeInsee: '69002', ifn: 2, nom: 'Aigueperse' },
    ])
    const enTeteCommune = screen.getByRole('columnheader', { name: /^Commune/ })
    const enTeteIndice = screen.getByRole('columnheader', { name: /^Indice/ })
    expect(enTeteCommune).toHaveAttribute('aria-sort', 'ascending')
    expect(enTeteIndice).not.toHaveAttribute('aria-sort')
    expect(communesAffichees()).toStrictEqual(['Affoux', 'Aigueperse', 'Belleville-en-Beaujolais'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par indice croissant' }))

    // THEN
    expect(enTeteIndice).toHaveAttribute('aria-sort', 'ascending')
    expect(enTeteCommune).not.toHaveAttribute('aria-sort')
    expect(communesAffichees()).toStrictEqual(['Aigueperse', 'Affoux', 'Belleville-en-Beaujolais'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par indice décroissant' }))

    // THEN
    expect(enTeteIndice).toHaveAttribute('aria-sort', 'descending')
    expect(communesAffichees()).toStrictEqual(['Belleville-en-Beaujolais', 'Affoux', 'Aigueperse'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par commune de A à Z' }))

    // THEN
    expect(enTeteCommune).toHaveAttribute('aria-sort', 'ascending')
    expect(communesAffichees()).toStrictEqual(['Affoux', 'Aigueperse', 'Belleville-en-Beaujolais'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par commune de Z à A' }))

    // THEN
    expect(enTeteCommune).toHaveAttribute('aria-sort', 'descending')
    expect(communesAffichees()).toStrictEqual(['Belleville-en-Beaujolais', 'Aigueperse', 'Affoux'])
  })

  it('chaque bouton de tri dit l’action qu’il déclenche, selon l’état du tri (RGAA 7.1)', async () => {
    // GIVEN
    afficherLeTableau([
      { codeInsee: '69001', ifn: 5, nom: 'Affoux' },
      { codeInsee: '69002', ifn: 2, nom: 'Aigueperse' },
    ])

    // THEN
    expect(boutonsDeTri()).toStrictEqual(['Trier par commune de Z à A', 'Trier par indice croissant'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par commune de Z à A' }))

    // THEN
    expect(boutonsDeTri()).toStrictEqual(['Trier par commune de A à Z', 'Trier par indice croissant'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par indice croissant' }))

    // THEN
    expect(boutonsDeTri()).toStrictEqual(['Trier par commune de A à Z', 'Trier par indice décroissant'])

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par indice décroissant' }))

    // THEN
    expect(boutonsDeTri()).toStrictEqual(['Trier par commune de A à Z', 'Trier par indice croissant'])
  })

  it('nomme le bouton de tri d’après la colonne territoire, ici département', () => {
    // WHEN
    render(
      <TableauFragilite
        lignes={lignesTableauFragilite(indiceFragilitePresenter([{ codeInsee: '41', ifn: 5, nom: 'Loir-et-Cher' }]))}
        nomColonneTerritoire="Département"
        titre="Indice de fragilité numérique par département"
      />
    )

    // THEN
    expect(boutonsDeTri()).toStrictEqual(['Trier par département de Z à A', 'Trier par indice croissant'])
  })

  it('pagine par 20 lignes, avec première, précédente, suivante et dernière page', async () => {
    // GIVEN
    afficherLeTableau(
      Array.from({ length: 45 }, (_, index) => ({
        codeInsee: `69${String(index).padStart(3, '0')}`,
        ifn: 5,
        nom: `Commune ${String(index).padStart(2, '0')}`,
      }))
    )
    const pagination = screen.getByRole('navigation', {
      name: 'Pagination du tableau : Indice de fragilité numérique par commune',
    })
    expect(within(pagination).getByRole('button', { current: 'page', name: '1' })).toBeInTheDocument()
    expect(within(pagination).getByRole('button', { name: 'Première page' })).toBeDisabled()
    expect(within(pagination).getByRole('button', { name: 'Page précédente' })).toBeDisabled()
    expect(communesAffichees()).toHaveLength(20)

    // WHEN
    await userEvent.click(within(pagination).getByRole('button', { name: 'Page suivante' }))

    // THEN
    expect(within(pagination).getByRole('button', { current: 'page', name: '2' })).toBeInTheDocument()
    expect(communesAffichees()[0]).toBe('Commune 20')

    // WHEN
    await userEvent.click(within(pagination).getByRole('button', { name: 'Dernière page' }))

    // THEN
    expect(within(pagination).getByRole('button', { current: 'page', name: '3' })).toBeInTheDocument()
    expect(within(pagination).getByRole('button', { name: 'Page suivante' })).toBeDisabled()
    expect(within(pagination).getByRole('button', { name: 'Dernière page' })).toBeDisabled()
    expect(communesAffichees()).toStrictEqual(['Commune 40', 'Commune 41', 'Commune 42', 'Commune 43', 'Commune 44'])

    // WHEN
    await userEvent.click(within(pagination).getByRole('button', { name: 'Page précédente' }))

    // THEN
    expect(within(pagination).getByRole('button', { current: 'page', name: '2' })).toBeInTheDocument()

    // WHEN
    await userEvent.click(within(pagination).getByRole('button', { name: 'Première page' }))

    // THEN
    expect(communesAffichees()[0]).toBe('Commune 00')

    // WHEN
    await userEvent.click(within(pagination).getByRole('button', { name: '3' }))

    // THEN
    expect(communesAffichees()[0]).toBe('Commune 40')
  })

  it('la pagination est une zone de navigation explicite dont les pages forment une liste ordonnée (RGAA 9.3, 12.6)', () => {
    // GIVEN
    afficherLeTableau(
      Array.from({ length: 45 }, (_, index) => ({
        codeInsee: `69${String(index).padStart(3, '0')}`,
        ifn: 5,
        nom: `Commune ${String(index).padStart(2, '0')}`,
      }))
    )

    // THEN
    const pagination = screen.getByRole('navigation', {
      name: 'Pagination du tableau : Indice de fragilité numérique par commune',
    })
    expect(pagination).toHaveAttribute('role', 'navigation')
    const liste = within(pagination).getByRole('list')
    expect(liste.tagName).toBe('OL')
    expect(liste).toHaveClass('fr-pagination__list')
  })

  it('un tri ramène à la première page', async () => {
    // GIVEN
    afficherLeTableau(
      Array.from({ length: 25 }, (_, index) => ({
        codeInsee: `69${String(index).padStart(3, '0')}`,
        ifn: index / 10,
        nom: `Commune ${String(index).padStart(2, '0')}`,
      }))
    )
    await userEvent.click(screen.getByRole('button', { name: 'Page suivante' }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Trier par indice croissant' }))

    // THEN
    expect(screen.getByRole('button', { current: 'page', name: '1' })).toBeInTheDocument()
    expect(communesAffichees()[0]).toBe('Commune 00')
  })
})

function afficherLeTableau(communes: Parameters<typeof indiceFragilitePresenter>[0]): void {
  render(
    <TableauFragilite
      lignes={lignesTableauFragilite(indiceFragilitePresenter(communes))}
      nomColonneTerritoire="Commune"
      titre="Indice de fragilité numérique par commune"
    />
  )
}

function communesAffichees(): ReadonlyArray<null | string> {
  return screen.getAllByRole('rowheader').map((cellule) => cellule.textContent)
}

function boutonsDeTri(): ReadonlyArray<string> {
  return within(screen.getByRole('table'))
    .getAllByRole('button')
    .map((bouton) => bouton.textContent)
}
