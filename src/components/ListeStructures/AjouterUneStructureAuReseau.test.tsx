import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import AjouterUneStructureAuReseau from './AjouterUneStructureAuReseau'
import { renderComponent } from '../testHelper'
import { StructureARattacherViewModel, StructuresARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

describe('ajouter une structure au réseau (#2442)', () => {
  it('s’ouvre à l’étape de recherche, avec le bouton « Ajouter au réseau » désactivé (T1)', () => {
    // WHEN
    afficherLeDrawer()

    // THEN
    expect(screen.getByRole('heading', { level: 3, name: 'Ajouter une structure au réseau' })).toBeDefined()
    expect(
      screen.getByText(
        'Recherchez une structure déjà inscrite sur Mon Inclusion Numérique, par son nom, son SIRET ou sa commune.'
      )
    ).toBeDefined()
    const champ = screen.getByRole('combobox', { name: 'Structure' })
    expect(champ.getAttribute('aria-expanded')).toBe('false')
    expect(champ.getAttribute('aria-autocomplete')).toBe('list')
    expect(screen.getByText('Nom, SIRET ou commune').id).toBe(champ.getAttribute('aria-describedby'))
    expect(screen.getByRole('button', { name: 'Rechercher' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(true)
  })

  it('ne recherche rien à 2 caractères, puis recherche dès le 3ᵉ sans clic (T20, T2)', async () => {
    // GIVEN
    const rechercher = vi.fn<() => Promise<StructuresARattacherViewModel>>().mockResolvedValue(resultatsCroix())
    afficherLeDrawer({ rechercher })

    // WHEN
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Cr')

    // THEN
    await new Promise((resolve) => {
      setTimeout(resolve, 400)
    })
    expect(rechercher).not.toHaveBeenCalled()

    // WHEN
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'o')

    // THEN
    const liste = await screen.findByRole('listbox', { name: 'Structure' })
    expect(rechercher).toHaveBeenCalledExactlyOnceWith({ groupementId: 21, recherche: 'Cro' })
    expect(screen.getByRole('combobox', { name: 'Structure' }).getAttribute('aria-expanded')).toBe('true')
    const options = within(liste).getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options[1].textContent).toBe(
      'Croix-Rouge française · Délégation du Pas-de-CalaisSainte-Catherine (62) · SIRET 792 272 916 00034'
    )
    expect(screen.getByText('3 structures trouvées').getAttribute('aria-live')).toBe('polite')
  })

  it('relance la recherche avec la loupe', async () => {
    // GIVEN
    const rechercher = vi.fn<() => Promise<StructuresARattacherViewModel>>().mockResolvedValue(resultatsCroix())
    afficherLeDrawer({ rechercher })
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Croix')
    await screen.findByRole('listbox')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

    // THEN
    await waitFor(() => {
      expect(rechercher).toHaveBeenCalledTimes(2)
    })
    expect(rechercher).toHaveBeenLastCalledWith({ groupementId: 21, recherche: 'Croix' })
  })

  it('affiche un message quand aucune structure ne correspond (T5)', async () => {
    // GIVEN
    const rechercher = vi.fn<() => Promise<StructuresARattacherViewModel>>().mockResolvedValue({
      annonce: 'Aucune structure trouvée. Vérifiez le nom, le SIRET ou la commune.',
      structures: [],
    })
    afficherLeDrawer({ rechercher })

    // WHEN
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'zzzz{Enter}')

    // THEN
    const messages = await screen.findAllByText('Aucune structure trouvée. Vérifiez le nom, le SIRET ou la commune.')
    expect(messages.length).toBeGreaterThan(0)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('une structure déjà dans le réseau, ou dans un autre, est signalée et ne peut pas être choisie (T6, T7)', async () => {
    // GIVEN
    afficherLeDrawer()
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Croix')
    const liste = await screen.findByRole('listbox')

    // WHEN
    const dejaDansLeReseau = within(liste).getByRole('option', { name: /Centre social/u })
    await userEvent.click(dejaDansLeReseau)

    // THEN
    expect(dejaDansLeReseau.getAttribute('aria-disabled')).toBe('true')
    expect(dejaDansLeReseau.textContent).toContain('Déjà dans votre réseau')
    const autreReseau = within(liste).getByRole('option', { name: /Unité locale/u })
    expect(autreReseau.getAttribute('aria-disabled')).toBe('true')
    expect(autreReseau.textContent).toContain('Déjà rattachée à un autre réseau')
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(true)
  })

  it('choisir une structure affiche sa carte récapitulative et active le bouton (T8, T9)', async () => {
    // GIVEN
    afficherLeDrawer()
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Croix')

    // WHEN
    await userEvent.click(await screen.findByRole('option', { name: /Délégation du Pas-de-Calais/u }))

    // THEN
    expect(screen.queryByRole('listbox')).toBeNull()
    const champ = screen.getByRole('combobox', { name: 'Structure' })
    expect((champ as HTMLInputElement).value).toBe('Croix-Rouge française · Délégation du Pas-de-Calais')
    const termes = screen.getAllByRole('term').map((terme) => terme.textContent)
    expect(termes).toStrictEqual(['Numéro SIRET/RIDET', 'Typologie', 'Adresse', 'Contact référent'])
    const definitions = screen.getAllByRole('definition').map((definition) => definition.textContent)
    expect(definitions).toStrictEqual([
      '79227291600034',
      'Association',
      '172 B RTE DE LENS 62223 SAINTE-CATHERINE',
      'Didier Durand, Directeurdidier.durand@example.com',
    ])
    const lienSiret = screen.getByRole('link', { name: '79227291600034' })
    expect(lienSiret.getAttribute('href')).toBe(
      'https://annuaire-entreprises.data.gouv.fr/etablissement/79227291600034'
    )
    expect(lienSiret.getAttribute('target')).toBe('_blank')
    expect(lienSiret.getAttribute('title')).toBe('79227291600034 – nouvelle fenêtre')
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(false)
  })

  it('un RIDET s’affiche sans lien et une information manquante vaut « Non renseigné » (T13, T21)', async () => {
    // GIVEN
    const caledonienne = structureARattacher({
      adresse: 'Non renseigné',
      contactReferent: null,
      id: 9,
      identifiant: { libelle: '1234567', lien: null },
      localisation: 'RIDET 1234567',
      nom: 'Association calédonienne',
      typologie: 'Non renseigné',
    })
    afficherLeDrawer({
      rechercher: vi
        .fn<() => Promise<StructuresARattacherViewModel>>()
        .mockResolvedValue({ annonce: '1 structure trouvée', structures: [caledonienne] }),
    })
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), '1234567')

    // WHEN
    await userEvent.click(await screen.findByRole('option', { name: /Association calédonienne/u }))

    // THEN
    expect(screen.queryByRole('link', { name: '1234567' })).toBeNull()
    const definitions = screen.getAllByRole('definition').map((definition) => definition.textContent)
    expect(definitions).toStrictEqual(['1234567', 'Non renseigné', 'Non renseigné', 'Non renseigné'])
  })

  it('effacer la structure choisie revient à la recherche, champ vide et bouton désactivé (T10)', async () => {
    // GIVEN
    afficherLeDrawer()
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Croix')
    await userEvent.click(await screen.findByRole('option', { name: /Délégation du Pas-de-Calais/u }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Effacer la structure sélectionnée' }))

    // THEN
    const champ = screen.getByRole('combobox', { name: 'Structure' })
    expect((champ as HTMLInputElement).value).toBe('')
    expect(champ).toHaveFocus()
    expect(screen.queryByRole('term')).toBeNull()
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(true)
  })

  it('se parcourt au clavier : flèches pour choisir, Entrée pour valider, option non sélectionnable ignorée (T16)', async () => {
    // GIVEN
    afficherLeDrawer()
    const champ = screen.getByRole('combobox', { name: 'Structure' })
    await userEvent.type(champ, 'Croix')
    await screen.findByRole('listbox')

    // WHEN
    await userEvent.keyboard('{ArrowDown}')

    // THEN
    const premiere = screen.getByRole('option', { name: /Unité locale/u })
    expect(champ.getAttribute('aria-activedescendant')).toBe(premiere.id)
    expect(premiere.getAttribute('aria-selected')).toBe('true')

    // WHEN
    await userEvent.keyboard('{Enter}')

    // THEN
    expect(screen.getByRole('listbox')).toBeDefined()

    // WHEN
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{Enter}')

    // THEN
    expect((champ as HTMLInputElement).value).toBe('Croix-Rouge française · Délégation du Pas-de-Calais')
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(false)
  })

  it('la touche Échap ferme d’abord la liste des suggestions, puis le drawer', async () => {
    // GIVEN
    const onFermer = vi.fn<() => void>()
    afficherLeDrawer({ onFermer })
    const champ = screen.getByRole('combobox', { name: 'Structure' })
    await userEvent.type(champ, 'Croix')
    await screen.findByRole('listbox')

    // WHEN
    await userEvent.keyboard('{Escape}')

    // THEN
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(champ.getAttribute('aria-expanded')).toBe('false')
    expect((champ as HTMLInputElement).value).toBe('Croix')
    expect(onFermer).not.toHaveBeenCalled()

    // WHEN
    await userEvent.keyboard('{Escape}')

    // THEN
    expect(onFermer).toHaveBeenCalledTimes(1)
  })

  it('ajoute la structure au réseau et prévient la liste (T11)', async () => {
    // GIVEN
    const rattacherUneStructureAUnReseauAction = vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValue(['OK'])
    const onAjoutee = vi.fn<(nom: string) => void>()
    afficherLeDrawer({ onAjoutee, rattacherUneStructureAUnReseauAction })
    await choisirLaDelegation()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter au réseau' }))

    // THEN
    expect(rattacherUneStructureAUnReseauAction).toHaveBeenCalledExactlyOnceWith({
      groupementId: 21,
      path: '/liste-structures',
      structureId: 7,
    })
    expect(onAjoutee).toHaveBeenCalledExactlyOnceWith('Croix-Rouge française · Délégation du Pas-de-Calais')
  })

  it('refusée par le serveur, la structure reste choisie et le message s’affiche en alerte (T14)', async () => {
    // GIVEN
    const message = 'Cette structure ne peut pas être ajoutée : elle est déjà rattachée à un réseau.'
    const onAjoutee = vi.fn<(nom: string) => void>()
    afficherLeDrawer({
      onAjoutee,
      rattacherUneStructureAUnReseauAction: vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValue([message]),
    })
    await choisirLaDelegation()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter au réseau' }))

    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe(message)
    expect(onAjoutee).not.toHaveBeenCalled()
    expect(screen.getAllByRole('term')).toHaveLength(4)
  })

  it('en cas d’erreur technique, la structure reste choisie et un message invite à réessayer (T18)', async () => {
    // GIVEN
    const onAjoutee = vi.fn<(nom: string) => void>()
    afficherLeDrawer({
      onAjoutee,
      rattacherUneStructureAUnReseauAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockRejectedValue(new Error('panne')),
    })
    await choisirLaDelegation()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter au réseau' }))

    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('Une erreur est survenue, veuillez réessayer.')
    expect(onAjoutee).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Ajouter au réseau' }).hasAttribute('disabled')).toBe(false)
  })
})

function afficherLeDrawer({
  onAjoutee = vi.fn<(nom: string) => void>(),
  onFermer = vi.fn<() => void>(),
  rattacherUneStructureAUnReseauAction = vi.fn<() => Promise<ReadonlyArray<string>>>(),
  rechercher = vi.fn<() => Promise<StructuresARattacherViewModel>>().mockResolvedValue(resultatsCroix()),
}: Readonly<{
  onAjoutee?(nom: string): void
  onFermer?(): void
  rattacherUneStructureAUnReseauAction?(): Promise<ReadonlyArray<string>>
  rechercher?(): Promise<StructuresARattacherViewModel>
}> = {}): void {
  renderComponent(
    <AjouterUneStructureAuReseau groupementId={21} labelId="titre-ajout" onAjoutee={onAjoutee} onFermer={onFermer} />,
    {
      pathname: '/liste-structures',
      rattacherUneStructureAUnReseauAction,
      rechercherDesStructuresARattacherAction: rechercher,
    }
  )
}

async function choisirLaDelegation(): Promise<void> {
  await userEvent.type(screen.getByRole('combobox', { name: 'Structure' }), 'Croix')
  await userEvent.click(await screen.findByRole('option', { name: /Délégation du Pas-de-Calais/u }))
}

function resultatsCroix(): StructuresARattacherViewModel {
  return {
    annonce: '3 structures trouvées',
    structures: [
      structureARattacher({
        estSelectionnable: false,
        id: 5,
        localisation: 'Arras (62) · SIRET 775 672 272 01234',
        mention: 'Déjà rattachée à un autre réseau',
        nom: 'Croix-Rouge française · Unité locale d’Arras',
      }),
      structureARattacher({}),
      structureARattacher({
        estSelectionnable: false,
        id: 6,
        localisation: 'Douai (59) · SIRET 418 335 902 00027',
        mention: 'Déjà dans votre réseau',
        nom: 'Centre social La Croix-Blanche',
      }),
    ],
  }
}

function structureARattacher(override: Partial<StructureARattacherViewModel>): StructureARattacherViewModel {
  return {
    adresse: '172 B RTE DE LENS 62223 SAINTE-CATHERINE',
    contactReferent: { email: 'didier.durand@example.com', nomEtFonction: 'Didier Durand, Directeur' },
    estSelectionnable: true,
    id: 7,
    identifiant: {
      libelle: '79227291600034',
      lien: 'https://annuaire-entreprises.data.gouv.fr/etablissement/79227291600034',
    },
    localisation: 'Sainte-Catherine (62) · SIRET 792 272 916 00034',
    mention: null,
    nom: 'Croix-Rouge française · Délégation du Pas-de-Calais',
    typologie: 'Association',
    ...override,
  }
}
