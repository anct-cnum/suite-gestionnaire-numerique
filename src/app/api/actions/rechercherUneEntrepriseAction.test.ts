import { describe, expect, it } from 'vitest'

import { rechercherUneEntrepriseAction } from './rechercherUneEntrepriseAction'
import * as lectureStructure from './shared/peutLireLaStructure'
import prisma from '../../../../prisma/prismaClient'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaStructureLoader } from '@/gateways/PrismaStructureLoader'
import { EntrepriseReadModel, RechercherUneEntreprise } from '@/use-cases/queries/RechercherUneEntreprise'

describe('rechercher une entreprise action', () => {
  it('étant donné un visiteur sans compte actif, quand il recherche une entreprise, alors la recherche est refusée', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockRejectedValueOnce(new Error('Utilisateur non trouvé'))
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle')

    // WHEN
    const recherche = rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    await expect(recherche).rejects.toThrow('Utilisateur non trouvé')
    expect(RechercherUneEntreprise.prototype.handle).not.toHaveBeenCalled()
  })

  it('étant donné un utilisateur connecté, quand il recherche une entreprise inconnue, alors aucune entreprise n’est trouvée', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce({ estTrouvee: false })

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(RechercherUneEntreprise.prototype.handle).toHaveBeenCalledWith({ siret: '13002603200016' })
    expect(resultat).toStrictEqual(['Aucune entreprise trouvée avec cet identifiant'])
  })

  it('étant donné une structure lisible par l’utilisateur, quand il recherche son SIRET, alors ses contacts existants sont renvoyés', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce(entreprise)
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce({
      contacts: [contactExistant],
      structureId: 244641,
    })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(true)

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(PrismaStructureLoader.prototype.contactsExistantsParSiret).toHaveBeenCalledWith('13002603200016')
    expect(lectureStructure.peutLireLaStructure).toHaveBeenCalledWith(244641)
    expect(resultat).toStrictEqual({ ...entrepriseViewModel, contactsExistants: [contactExistant] })
  })

  it('étant donné une structure hors du périmètre de l’utilisateur, quand il recherche son SIRET, alors l’entreprise est renvoyée sans ses contacts', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce(entreprise)
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce({
      contacts: [contactExistant],
      structureId: 244641,
    })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(false)

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(resultat).toStrictEqual(entrepriseViewModel)
  })

  it('étant donné une structure lisible sans contact, quand l’utilisateur recherche son SIRET, alors l’entreprise est renvoyée sans contacts', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce(entreprise)
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce({
      contacts: [],
      structureId: 244641,
    })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(true)

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(resultat).toStrictEqual(entrepriseViewModel)
  })

  it('étant donné une entreprise sans structure connue, quand l’utilisateur recherche son SIRET, alors l’entreprise est renvoyée sans contacts', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce(entreprise)
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce(null)
    const peutLire = vi.spyOn(lectureStructure, 'peutLireLaStructure')

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(resultat).toStrictEqual(entrepriseViewModel)
    expect(peutLire).not.toHaveBeenCalled()
  })

  it.each([
    { activitePrincipaleLibelle: undefined, intention: 'sans libellé' },
    { activitePrincipaleLibelle: '', intention: 'avec un libellé vide' },
  ])(
    'étant donné une entreprise $intention, quand l’utilisateur recherche son SIRET, alors le libellé de son code NAF 2025 est lu dans la nomenclature',
    async ({ activitePrincipaleLibelle }) => {
      // GIVEN
      vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
      vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce({
        ...entreprise,
        activitePrincipale: '84.11Y',
        activitePrincipaleLibelle,
      })
      vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce(null)
      const rechercheLibelle = vi.spyOn(prisma.naf, 'findUnique').mockResolvedValueOnce({
        code: '84.11Y',
        created_at: null,
        id: 1,
        intitule_court: 'Activités d’administration publique générale',
        intitule_long: 'Activités d’administration publique générale',
        updated_at: null,
      })

      // WHEN
      const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

      // THEN
      expect(rechercheLibelle).toHaveBeenCalledWith({ where: { code: '84.11Y' } })
      expect(resultat).toStrictEqual({
        ...entrepriseViewModel,
        activitePrincipale: '84.11Y',
        activitePrincipaleLibelle: 'Activités d’administration publique générale',
      })
    }
  )

  it('étant donné une entreprise dont le libellé d’activité est déjà fourni, quand l’utilisateur recherche son SIRET, alors la nomenclature n’est pas consultée', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce(entreprise)
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce(null)
    const rechercheLibelle = vi.spyOn(prisma.naf, 'findUnique')

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(resultat).toStrictEqual(entrepriseViewModel)
    expect(rechercheLibelle).not.toHaveBeenCalled()
  })

  it('étant donné une entreprise sans code d’activité à l’INSEE, quand l’utilisateur recherche son SIRET, alors l’activité est affichée comme non renseignée sans chercher de libellé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(RechercherUneEntreprise.prototype, 'handle').mockResolvedValueOnce({
      ...entreprise,
      activitePrincipale: null,
      activitePrincipaleLibelle: undefined,
    })
    vi.spyOn(PrismaStructureLoader.prototype, 'contactsExistantsParSiret').mockResolvedValueOnce(null)
    const rechercheLibelle = vi.spyOn(prisma.naf, 'findUnique')

    // WHEN
    const resultat = await rechercherUneEntrepriseAction({ siret: '13002603200016' })

    // THEN
    expect(resultat).toStrictEqual({ ...entrepriseViewModel, activitePrincipale: '—', activitePrincipaleLibelle: '—' })
    expect(rechercheLibelle).not.toHaveBeenCalled()
  })
})

const entreprise: EntrepriseReadModel = {
  activitePrincipale: '84.11Z',
  activitePrincipaleLibelle: 'Administration publique générale',
  adresse: '1 rue de la Paix 75001 Paris',
  categorieJuridiqueCode: '7210',
  categorieJuridiqueLibelle: 'Commune',
  codeInsee: '75101',
  codePostal: '75001',
  commune: 'Paris',
  denomination: 'Commune de test',
  identifiant: '13002603200016',
  nomVoie: 'rue de la Paix',
  numeroVoie: '1',
}

const entrepriseViewModel = {
  activitePrincipale: '84.11Z',
  activitePrincipaleLibelle: 'Administration publique générale',
  adresse: '1 rue de la Paix 75001 Paris',
  categorieJuridiqueCode: '7210',
  categorieJuridiqueLibelle: 'Commune',
  codeInsee: '75101',
  codePostal: '75001',
  commune: 'Paris',
  denomination: 'Commune de test',
  identifiant: '13002603200016',
  nomVoie: 'rue de la Paix',
  numeroVoie: '1',
}

const contactExistant = {
  email: 'lea.durand@example.com',
  fonction: 'Directrice',
  id: 12,
  nom: 'Durand',
  prenom: 'Léa',
}
