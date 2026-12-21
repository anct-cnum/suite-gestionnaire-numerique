import { screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import CreerUnGroupement from './CreerUnGroupement'
import { renderComponent } from '../testHelper'
import { TerritoiresDUnHubViewModel } from '@/presenters/groupementsPresenter'
import { StructuresARattacherViewModel } from '@/presenters/structuresARattacherPresenter'

describe('créer un groupement (#2464, lot 2)', () => {
  it('présente le nom, le type (grand réseau par défaut) et la structure de rattachement facultative', () => {
    // WHEN
    afficherLeDrawer()

    // THEN
    expect(screen.getByRole('heading', { level: 3, name: 'Créer un groupement' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Un groupement réunit des structures déjà inscrites sur Mon Inclusion Numérique. Ses gestionnaires voient les données de toutes ses structures.'
      )
    ).toBeInTheDocument()
    const nom = screen.getByRole('textbox', {
      name: 'Nom du groupement Nom affiché aux gestionnaires et dans les listes. Exemple : Chambres d’agriculture',
    })
    expect(nom).toBeRequired()
    const types = screen.getByRole('group', {
      name: 'Type de groupement Le type détermine l’espace proposé aux gestionnaires.',
    })
    expect(types).toBeInTheDocument()
    expect(
      screen.getByRole('radio', { name: 'Grand réseau Réseau national de structures, par exemple La Poste' })
    ).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Hub Réseau d’animation régional ou départemental' })).not.toBeChecked()
    expect(screen.getByRole('combobox', { name: 'Structure de rattachement (facultatif)' })).toBeInTheDocument()
    expect(screen.getByText('Siège ou structure mère. Recherche par nom, SIRET ou commune')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: /Territoire du hub/u })).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('« Créer le groupement » reste désactivé sans nom, ou pour un hub sans territoire (T9)', async () => {
    // GIVEN
    afficherLeDrawer()
    const creer = screen.getByRole('button', { name: 'Créer le groupement' })
    expect(creer).toBeDisabled()

    // WHEN
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), '   ')

    // THEN
    expect(creer).toBeDisabled()

    // WHEN
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'Hub du Sud')

    // THEN
    expect(creer).toBeEnabled()

    // WHEN
    await userEvent.click(screen.getByRole('radio', { name: /^Hub/u }))

    // THEN
    expect(
      screen.getByRole('group', {
        name: 'Territoire du hub Au moins une région ou un département, éventuellement d’une autre région.',
      })
    ).toBeInTheDocument()
    expect(creer).toBeDisabled()

    // WHEN
    await choisir('Régions', 'Provence-Alpes-Côte d’Azur')

    // THEN
    expect(creer).toBeEnabled()
  })

  it('crée un grand réseau avec sa structure de rattachement, sans territoire (T5)', async () => {
    // GIVEN
    const creerUnGroupementAction = vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(['OK'])
    const rechercherUneStructureDeRattachementAction = vi
      .fn<() => Promise<StructuresARattacherViewModel>>()
      .mockResolvedValue(croixRouge)
    const onCree = vi.fn<(nom: string) => void>()
    afficherLeDrawer({ creerUnGroupementAction, onCree, rechercherUneStructureDeRattachementAction })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), ' Croix-Rouge française ')
    await userEvent.type(screen.getByRole('combobox', { name: 'Structure de rattachement (facultatif)' }), 'croix')
    await userEvent.click(await screen.findByRole('option', { name: /Croix-Rouge française · Siège/u }))

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect(rechercherUneStructureDeRattachementAction).toHaveBeenCalledWith({ recherche: 'croix' })
    expect(creerUnGroupementAction).toHaveBeenCalledExactlyOnceWith({
      nom: 'Croix-Rouge française',
      structureDeRattachementId: 7,
      territoire: { departements: [], regions: [] },
      type: 'grand_reseau',
    })
    expect(onCree).toHaveBeenCalledExactlyOnceWith('Croix-Rouge française')
  })

  it('crée un hub sur une région et deux départements d’une autre région, sans structure de rattachement (T6, T7)', async () => {
    // GIVEN
    const creerUnGroupementAction = vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValueOnce(['OK'])
    afficherLeDrawer({ creerUnGroupementAction })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'Hub du Sud')
    await userEvent.click(screen.getByRole('radio', { name: /^Hub/u }))
    await choisir('Régions', 'Provence-Alpes-Côte d’Azur')
    await choisir('Départements', '2A · Corse-du-Sud')
    await choisir('Départements', '2B · Haute-Corse')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect(creerUnGroupementAction).toHaveBeenCalledExactlyOnceWith({
      nom: 'Hub du Sud',
      structureDeRattachementId: null,
      territoire: { departements: ['2A', '2B'], regions: ['93'] },
      type: 'hub',
    })
  })

  it('le territoire choisi pour un hub n’est pas envoyé si l’on revient à « Grand réseau », et revient avec « Hub »', async () => {
    // GIVEN
    const creerUnGroupementAction = vi.fn<() => Promise<ReadonlyArray<string>>>().mockResolvedValue(['OK'])
    afficherLeDrawer({ creerUnGroupementAction })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'La Poste')
    await userEvent.click(screen.getByRole('radio', { name: /^Hub/u }))
    await choisir('Départements', '2A · Corse-du-Sud')

    // WHEN
    await userEvent.click(screen.getByRole('radio', { name: /^Grand réseau/u }))
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))
    await userEvent.click(screen.getByRole('radio', { name: /^Hub/u }))

    // THEN
    expect(creerUnGroupementAction).toHaveBeenCalledExactlyOnceWith({
      nom: 'La Poste',
      structureDeRattachementId: null,
      territoire: { departements: [], regions: [] },
      type: 'grand_reseau',
    })
    expect(screen.getByText('2A · Corse-du-Sud')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Créer le groupement' })).toBeEnabled()
  })

  it('un refus du serveur s’affiche dans le drawer, qui reste ouvert avec la saisie (T8)', async () => {
    // GIVEN
    const onCree = vi.fn<(nom: string) => void>()
    afficherLeDrawer({
      creerUnGroupementAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockResolvedValueOnce(['Ce nom est déjà pris par un autre groupement.'])
        .mockReturnValueOnce(new Promise(() => undefined)),
      onCree,
    })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'La Poste')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('Ce nom est déjà pris par un autre groupement.')
    expect(screen.getByRole('textbox', { name: /Nom du groupement/u })).toHaveValue('La Poste')
    expect(screen.getByRole('button', { name: 'Créer le groupement' })).toBeEnabled()
    expect(onCree).not.toHaveBeenCalled()

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN le message précédent disparaît pendant le nouvel essai
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('une panne technique est signalée par un message générique', async () => {
    // GIVEN
    afficherLeDrawer({
      creerUnGroupementAction: vi.fn<() => Promise<ReadonlyArray<string>>>().mockRejectedValueOnce(new Error('panne')),
    })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'La Poste')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect((await screen.findByRole('alert')).textContent).toBe('Une erreur est survenue, veuillez réessayer.')
  })

  it('le bouton est désactivé pendant l’enregistrement', async () => {
    // GIVEN
    const enregistrement = Promise.withResolvers<ReadonlyArray<string>>()
    afficherLeDrawer({
      creerUnGroupementAction: vi
        .fn<() => Promise<ReadonlyArray<string>>>()
        .mockReturnValueOnce(enregistrement.promise),
    })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom du groupement/u }), 'La Poste')

    // WHEN
    await userEvent.click(screen.getByRole('button', { name: 'Créer le groupement' }))

    // THEN
    expect(screen.getByRole('button', { name: 'Créer le groupement' })).toBeDisabled()
    enregistrement.resolve(['OK'])
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Créer le groupement' })).toBeEnabled()
    })
  })

  it('la touche Échap dans la recherche de structure ferme le drawer', async () => {
    // GIVEN
    const onFermer = vi.fn<() => void>()
    afficherLeDrawer({ onFermer })
    await userEvent.click(screen.getByRole('combobox', { name: 'Structure de rattachement (facultatif)' }))

    // WHEN
    await userEvent.keyboard('{Escape}')

    // THEN
    expect(onFermer).toHaveBeenCalledTimes(1)
  })
})

async function choisir(liste: string, option: string): Promise<void> {
  await userEvent.click(screen.getByRole('combobox', { name: liste }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

function afficherLeDrawer(
  options: Readonly<{
    creerUnGroupementAction?(): Promise<ReadonlyArray<string>>
    onCree?(nom: string): void
    onFermer?(): void
    rechercherUneStructureDeRattachementAction?(): Promise<StructuresARattacherViewModel>
  }> = {}
): void {
  renderComponent(
    <CreerUnGroupement
      labelId="titre-creer-un-groupement"
      onCree={options.onCree ?? vi.fn<() => void>()}
      onFermer={options.onFermer ?? vi.fn<() => void>()}
      territoires={territoires}
    />,
    {
      creerUnGroupementAction: options.creerUnGroupementAction ?? vi.fn<() => Promise<ReadonlyArray<string>>>(),
      rechercherUneStructureDeRattachementAction:
        options.rechercherUneStructureDeRattachementAction ?? vi.fn<() => Promise<StructuresARattacherViewModel>>(),
    }
  )
}

const territoires: TerritoiresDUnHubViewModel = {
  departements: [
    { label: '13 · Bouches-du-Rhône', value: '13' },
    { label: '2A · Corse-du-Sud', value: '2A' },
    { label: '2B · Haute-Corse', value: '2B' },
  ],
  regions: [
    { label: 'Corse', value: '94' },
    { label: 'Provence-Alpes-Côte d’Azur', value: '93' },
  ],
}

const croixRouge: StructuresARattacherViewModel = {
  annonce: '1 structure trouvée',
  structures: [
    {
      adresse: '98 rue Didot 75014 Paris',
      contactReferent: null,
      estSelectionnable: true,
      id: 7,
      identifiant: { libelle: '77567227200017', lien: null },
      localisation: 'Paris (75) · SIRET 775 672 272 00017',
      mention: null,
      nom: 'Croix-Rouge française · Siège',
      typologie: 'Association',
    },
  ],
}
