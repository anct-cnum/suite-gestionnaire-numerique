import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as nextAuth from 'next-auth/react'
import { beforeAll, describe, expect, it } from 'vitest'

import EnTete from './EnTete'
import { renderComponent, stubbedServerAction } from '@/components/testHelper'
import { sessionUtilisateurViewModelFactory } from '@/presenters/testHelper'

describe('en-tête : en tant qu’utilisateur authentifié', () => {
  beforeAll(() => {
    HTMLElement.prototype.showPopover = function () {
      this.setAttribute('open', '')
      this.style.display = ''
    }
    HTMLElement.prototype.hidePopover = function () {
      this.removeAttribute('open')
      this.style.display = 'none'
    }
    /* eslint-disable testing-library/no-node-access */
    document.addEventListener('click', (event) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>('[popovertarget]')
      if (button) {
        const targetId = button.getAttribute('popovertarget')
        const action = button.getAttribute('popovertargetaction') ?? 'toggle'
        const target = targetId ? document.getElementById(targetId) : null
        if (target) {
          if (action === 'show') {
            target.showPopover()
          } else if (action === 'hide') {
            target.hidePopover()
          } else if (target.hasAttribute('open')) {
            target.hidePopover()
          } else {
            target.showPopover()
          }
        }
      }
    })
    /* eslint-enable testing-library/no-node-access */
  })

  it('quand j’affiche l’en-tête alors j’affiche le bouton d’accueil et le menu utilisateur', () => {
    // WHEN
    afficherLEnTete()

    // THEN
    const accueil = screen.getByRole('link', { name: 'MIN / Mednum' })
    expect(accueil).toHaveAttribute('href', '/tableau-de-bord')
    expect(accueil).toHaveAttribute('title', 'Accueil')

    const monCompte = screen.getByRole('button', { name: 'Martin Tartempion' })
    expect(monCompte).toHaveAttribute('popovertarget', 'drawerMenuUtilisateurId')
    expect(monCompte).toHaveAttribute('type', 'button')
  })

  it('quand je clique sur le bouton affichant mes nom et prénom alors le menu utilisateur s’ouvre', async () => {
    // GIVEN
    afficherLEnTetePeutChangerDeRole()

    // WHEN
    jOuvreLeMenuUtilisateur()

    // THEN
    const drawer = screen.getByRole('dialog', { hidden: false })

    const deconnexion = within(drawer).getByRole('button', { name: 'Se déconnecter' })
    expect(deconnexion).toHaveAttribute('name', 'deconnexion')
    expect(deconnexion).toHaveAttribute('type', 'button')

    expect(within(drawer).getByRole('presentation')).toHaveAttribute('alt', '')

    const prenom = within(drawer).getByText('Martin')
    expect(prenom).toBeInTheDocument()

    const nom = within(drawer).getByText('Tartempion')
    expect(nom).toBeInTheDocument()

    const email = within(drawer).getByText('martin.tartempion@example.net')
    expect(email).toBeInTheDocument()

    const liens = within(within(drawer).getByRole('list', { name: 'liens-menu' })).getAllByRole('listitem')
    expect(liens).toHaveLength(3)

    const mesInformations = within(liens[0]).getByRole('link', { name: 'Mes informations' })
    expect(mesInformations).toHaveAttribute('href', '/mes-informations-personnelles')
    expect(mesInformations).toHaveAttribute('aria-controls', 'drawerMenuUtilisateurId')

    const mesParametres = within(liens[1]).getByRole('link', { name: 'Mes paramètres' })
    expect(mesParametres).toHaveAttribute('href', '/mes-parametres')
    expect(mesParametres).toHaveAttribute('aria-controls', 'drawerMenuUtilisateurId')

    const mesUtilisateurs = within(liens[2]).getByRole('link', { name: 'Mon équipe' })
    expect(mesUtilisateurs).toHaveAttribute('href', '/mes-utilisateurs')
    expect(mesUtilisateurs).toHaveAttribute('aria-controls', 'drawerMenuUtilisateurId')

    const roles = within(drawer).getByRole('combobox', { name: 'Rôle' })
    expect(roles).toHaveAttribute('aria-controls', 'drawerMenuUtilisateurId')
    await userEvent.click(roles)
    const admin = await within(drawer).findByRole('option', { name: 'Administrateur dispositif' })
    expect(admin).toBeInTheDocument()
    const gestionnaireDepartement = within(drawer).getByRole('option', { name: 'Gestionnaire département' })
    expect(gestionnaireDepartement).toBeInTheDocument()
    const gestionnaireRegion = within(drawer).getByRole('option', { name: 'Gestionnaire région' })
    expect(gestionnaireRegion).toBeInTheDocument()
    const gestionnaireStructure = within(drawer).getByRole('option', { name: 'Gestionnaire structure' })
    expect(gestionnaireStructure).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
  })

  describe('le menu utilisateur étant ouvert', () => {
    it('quand je clique sur le bouton de déconnexion alors je suis déconnecté', () => {
      // GIVEN
      vi.spyOn(nextAuth, 'signOut').mockResolvedValueOnce({ url: '' })
      afficherLEnTete()

      // WHEN
      jOuvreLeMenuUtilisateur()
      jeMeDeconnecte()

      // THEN
      expect(nextAuth.signOut).toHaveBeenCalledWith({ callbackUrl: '/connexion' })
    })

    it('quand je change de rôle dans le sélecteur de rôle alors mon rôle change et la page courante est rafraîchie', async () => {
      // GIVEN
      const changerMonRoleAction = stubbedServerAction(['OK'])
      afficherLEnTetePeutChangerDeRole(changerMonRoleAction)

      // WHEN
      jOuvreLeMenuUtilisateur()
      await jeChangeMonRole()

      // THEN
      await waitFor(() => {
        expect(changerMonRoleAction).toHaveBeenCalledWith({ nouveauRole: 'Gestionnaire structure', path: '/' })
      })
    })

    it('quand je clique sur fermer, alors le drawer se ferme', () => {
      // GIVEN
      afficherLEnTete()

      // WHEN
      jOuvreLeMenuUtilisateur()
      const drawer = screen.getByRole('dialog', { hidden: false })
      const fermer = jeFermeLeMenuUtilisateur()

      // THEN
      expect(fermer).toHaveAttribute('popovertarget', 'drawerMenuUtilisateurId')
      expect(drawer).not.toBeVisible()
    })

    it('si je ne suis pas autorisé à changer de rôle, alors le sélecteur de rôle n’est pas affiché', () => {
      // GIVEN
      afficherLEnTete()

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.queryByRole('combobox', { name: 'Rôle' })).not.toBeInTheDocument()
    })

    it('si le rôle est gestionnaire_structure et que je suis superadmin, alors le sélecteur de structure s’affiche', () => {
      // GIVEN
      afficherLEnTetePeutChangerDeRole()

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.getByLabelText('Structure')).toBeInTheDocument()
    })

    it('si le rôle n’est pas gestionnaire_structure, alors le sélecteur de structure ne s’affiche pas', () => {
      // GIVEN
      renderComponent(<EnTete />, {
        sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
          peutChangerDeRole: true,
          role: {
            doesItBelongToGroupeAdmin: true,
            libelle: 'Mednum',
            nom: 'Administrateur dispositif',
            pictogramme: 'support-animation',
            rolesGerables: [],
            type: 'administrateur_dispositif',
          },
        }),
      })

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })

    it('si le rôle est gestionnaire_departement et que je suis superadmin, alors le sélecteur de département s’affiche mais pas celui de structure', () => {
      // GIVEN
      afficherLEnTeteGestionnaireDepartement(true)

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.getByLabelText('Département')).toBeInTheDocument()
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })

    it('si le rôle est gestionnaire_departement mais que je ne suis pas superadmin, alors le sélecteur de département ne s’affiche pas', () => {
      // GIVEN
      afficherLEnTeteGestionnaireDepartement(false)

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.queryByLabelText('Département')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })

    it('si le rôle est gestionnaire_region et que je suis superadmin, alors le sélecteur de région s’affiche mais pas celui de structure', () => {
      // GIVEN
      afficherLEnTeteGestionnaireRegion(true)

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.getByLabelText('Région')).toBeInTheDocument()
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })

    it('si le rôle est gestionnaire_region mais que je ne suis pas superadmin, alors le sélecteur de région ne s’affiche pas', () => {
      // GIVEN
      afficherLEnTeteGestionnaireRegion(false)

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.queryByLabelText('Région')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })

    it('quand je change de région dans le sélecteur de région alors ma région change et la page courante est rafraîchie', async () => {
      // GIVEN
      const changerMaRegionAction = stubbedServerAction(['OK'])
      renderComponent(<EnTete />, {
        changerMaRegionAction,
        sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
          codeRegion: '84',
          peutChangerDeRole: true,
          role: {
            doesItBelongToGroupeAdmin: false,
            libelle: 'Auvergne-Rhône-Alpes',
            nom: 'Gestionnaire région',
            pictogramme: 'maille',
            rolesGerables: [],
            type: 'gestionnaire_region',
          },
        }),
      })

      // WHEN
      jOuvreLeMenuUtilisateur()
      await userEvent.click(screen.getByRole('combobox', { name: 'Région' }))
      await userEvent.click(await screen.findByRole('option', { name: "(93) Provence-Alpes-Côte d'Azur" }))

      // THEN
      await waitFor(() => {
        expect(changerMaRegionAction).toHaveBeenCalledWith({ nouveauCodeRegion: '93', path: '/' })
      })
    })

    it('si le rôle est gestionnaire_structure mais que je ne suis pas superadmin, alors le sélecteur de structure ne s’affiche pas', () => {
      // GIVEN
      renderComponent(<EnTete />, {
        sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
          peutChangerDeRole: false,
          role: {
            doesItBelongToGroupeAdmin: false,
            libelle: 'Structure Test',
            nom: 'Gestionnaire structure',
            pictogramme: 'support-animation',
            rolesGerables: [],
            type: 'gestionnaire_structure',
          },
        }),
      })

      // WHEN
      jOuvreLeMenuUtilisateur()

      // THEN
      expect(screen.queryByLabelText('Structure')).not.toBeInTheDocument()
    })
  })

  function jOuvreLeMenuUtilisateur(): void {
    presserLeBouton('Martin Tartempion')
  }

  function jeFermeLeMenuUtilisateur(): HTMLElement {
    return presserLeBouton('Fermer le menu')
  }

  async function jeChangeMonRole(): Promise<void> {
    await userEvent.click(screen.getByRole('combobox', { name: 'Rôle' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Gestionnaire structure' }))
  }

  function jeMeDeconnecte(): void {
    presserLeBouton('Se déconnecter')
  }

  function afficherLEnTete(
    spiedChangerMonRoleAction = async (): Promise<Array<string>> => Promise.resolve(['OK'])
  ): void {
    renderComponent(<EnTete />, {
      changerMonRoleAction: spiedChangerMonRoleAction,
      sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
        peutChangerDeRole: false,
      }),
    })
  }

  function afficherLEnTetePeutChangerDeRole(
    spiedChangerMonRoleAction = async (): Promise<ReadonlyArray<string>> => Promise.resolve(['OK'])
  ): void {
    renderComponent(<EnTete />, {
      changerMonRoleAction: spiedChangerMonRoleAction,
      sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
        peutChangerDeRole: true,
      }),
    })
  }

  function afficherLEnTeteGestionnaireDepartement(peutChangerDeRole: boolean): void {
    renderComponent(<EnTete />, {
      sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
        peutChangerDeRole,
        role: {
          doesItBelongToGroupeAdmin: false,
          libelle: 'Rhône',
          nom: 'Gestionnaire département',
          pictogramme: 'maille',
          rolesGerables: [],
          type: 'gestionnaire_departement',
        },
      }),
    })
  }

  function afficherLEnTeteGestionnaireRegion(peutChangerDeRole: boolean): void {
    renderComponent(<EnTete />, {
      sessionUtilisateurViewModel: sessionUtilisateurViewModelFactory({
        codeRegion: '84',
        peutChangerDeRole,
        role: {
          doesItBelongToGroupeAdmin: false,
          libelle: 'Auvergne-Rhône-Alpes',
          nom: 'Gestionnaire région',
          pictogramme: 'maille',
          rolesGerables: [],
          type: 'gestionnaire_region',
        },
      }),
    })
  }

  function presserLeBouton(name: string): HTMLElement {
    const button = screen.getByRole('button', { name })
    fireEvent.click(button)
    return button
  }
})
