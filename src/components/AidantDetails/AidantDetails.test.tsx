import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import AidantDetails from './AidantDetails'
import { presentAidantDetails } from '@/presenters/AidantDetailsPresenter'
import { AidantDetailsReadModel } from '@/use-cases/queries/RecupererAidantDetails'

describe('fiche aidant : structure employeuse', () => {
  // Le sommaire (MenuCollant) observe les sections via IntersectionObserver, absent de jsdom.
  // beforeEach obligatoire : unstubGlobals=true réinitialise les stubs avant chaque test.
  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        disconnect(): void {
          // rien à faire en test
        }

        observe(): void {
          // rien à faire en test
        }

        unobserve(): void {
          // rien à faire en test
        }
      }
    )
  })

  it('sans structure employeuse (ancien aidant), le signale comme pour les lieux d’activité', () => {
    // GIVEN
    const readModel = aidantReadModel({ structureEmployeuseId: null })

    // WHEN
    render(<AidantDetails data={presentAidantDetails(readModel, false)} />)

    // THEN
    const section = screen.getByRole('region', { name: 'Structure employeuse' })
    expect(section.textContent).toContain('👻 Aucune structure employeuse trouvée pour CARTEL Arnaud')
    expect(screen.queryByText('Raison sociale')).not.toBeInTheDocument()
  })

  it('avec une structure employeuse, en affiche la raison sociale', () => {
    // GIVEN
    const readModel = aidantReadModel({ structureEmployeuseId: 8324 })

    // WHEN
    render(<AidantDetails data={presentAidantDetails(readModel, false)} />)

    // THEN
    expect(screen.getByText('Raison sociale')).toBeInTheDocument()
    expect(screen.getByText('OUVERTURE RENCONTRES ET EVOLUTION')).toBeInTheDocument()
    expect(screen.queryByText(/Aucune structure employeuse/)).not.toBeInTheDocument()
  })
})

function aidantReadModel(override: Partial<AidantDetailsReadModel>): AidantDetailsReadModel {
  return {
    codeDepartementEmployeur: null,
    coopId: 'ad5e5085-53aa-4889-9433-359d0dedb169',
    emails: [],
    id: 22279,
    lieuxActivite: [],
    nom: 'CARTEL',
    prenom: 'Arnaud',
    structureEmployeuse:
      override.structureEmployeuseId === null
        ? { adresse: '', contacts: [], departement: '', nom: '', region: '', siret: '', type: '' }
        : {
            adresse: '1 rue de la Paix 21800 Quetigny',
            contacts: [],
            departement: '21',
            nom: 'OUVERTURE RENCONTRES ET EVOLUTION',
            region: 'Bourgogne-Franche-Comté',
            siret: '41883205100035',
            type: 'Association',
          },
    structureEmployeuseId: 8324,
    tags: ['Médiateur'],
    telephone: '',
    ...override,
  }
}
