import { describe, expect, it } from 'vitest'

import { entreprisePresenter } from './entreprisePresenter'
import { EntrepriseReadModel } from '@/use-cases/queries/RechercherUneEntreprise'

describe('entreprise presenter', () => {
  it.each([
    {
      activitePrincipale: '84.11Y',
      activitePrincipaleLibelle: 'Activités d’administration publique générale',
      codeAttendu: '84.11Y',
      intention: 'affiche le libellé de l’activité principale',
      libelleAttendu: 'Activités d’administration publique générale',
    },
    {
      activitePrincipale: '84.11Y',
      activitePrincipaleLibelle: undefined,
      codeAttendu: '84.11Y',
      intention: 'affiche le code NAF quand son libellé est inconnu',
      libelleAttendu: 'Code NAF 84.11Y',
    },
    {
      activitePrincipale: null,
      activitePrincipaleLibelle: undefined,
      codeAttendu: '—',
      intention: 'affiche un tiret, jamais « null », quand l’INSEE ne fournit pas de code',
      libelleAttendu: '—',
    },
  ])('$intention', ({ activitePrincipale, activitePrincipaleLibelle, codeAttendu, libelleAttendu }) => {
    // GIVEN
    const readModel: EntrepriseReadModel = { ...entreprise, activitePrincipale, activitePrincipaleLibelle }

    // WHEN
    const viewModel = entreprisePresenter(readModel)

    // THEN
    expect(viewModel.activitePrincipale).toBe(codeAttendu)
    expect(viewModel.activitePrincipaleLibelle).toBe(libelleAttendu)
  })
})

const entreprise: EntrepriseReadModel = {
  activitePrincipale: '84.11Y',
  adresse: '20 AVENUE DE SEGUR, 75007 PARIS',
  categorieJuridiqueCode: '7389',
  categorieJuridiqueLibelle: 'Établissement public national à caractère administratif',
  codeInsee: '75107',
  codePostal: '75007',
  commune: 'PARIS',
  denomination: 'AGENCE NATIONALE DE LA COHESION DES TERRITOIRES',
  identifiant: '13002603200016',
  nomVoie: 'AVENUE DE SEGUR',
  numeroVoie: '20',
}
