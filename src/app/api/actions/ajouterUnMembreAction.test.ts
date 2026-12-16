import * as nextCache from 'next/cache'
import { describe, expect, it } from 'vitest'

import { ajouterUnMembreAction } from './ajouterUnMembreAction'
import * as lectureStructure from './shared/peutLireLaStructure'
import { Structure } from '@/domain/Structure'
import { gouvernanceFactory, utilisateurFactory } from '@/domain/testHelper'
import { ApiBanGeocodingGateway } from '@/gateways/apiBan/ApiBanGeocodingGateway'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaGouvernanceRepository } from '@/gateways/PrismaGouvernanceRepository'
import { PrismaStructureRepository } from '@/gateways/PrismaStructureRepository'
import { PrismaTransactionRepository } from '@/gateways/PrismaTransactionRepository'
import { PrismaUtilisateurRepository } from '@/gateways/PrismaUtilisateurRepository'

describe('ajouter un membre action', () => {
  it('refuse de modifier ou supprimer les contacts existants d’une structure hors du périmètre du gestionnaire', async () => {
    // GIVEN
    etantDonneUneStructureExistante()
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(false)
    const transaction = vi.spyOn(PrismaTransactionRepository.prototype, 'transaction')

    // WHEN
    const messages = await ajouterUnMembreAction(parametres)

    // THEN
    expect(lectureStructure.peutLireLaStructure).toHaveBeenCalledWith(STRUCTURE)
    expect(transaction).not.toHaveBeenCalled()
    expect(messages).toStrictEqual([
      'Les contacts existants de cette structure ne peuvent être ni modifiés ni supprimés : vous pouvez seulement en ajouter.',
    ])
  })

  it('ajoute le membre et met à jour les contacts d’une structure lisible par le gestionnaire', async () => {
    // GIVEN
    etantDonneUneStructureExistante()
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(true)
    vi.spyOn(ApiBanGeocodingGateway.prototype, 'geocoder').mockResolvedValueOnce(null)
    const transaction = vi.spyOn(PrismaTransactionRepository.prototype, 'transaction').mockResolvedValueOnce(undefined)

    // WHEN
    const messages = await ajouterUnMembreAction(parametres)

    // THEN
    expect(lectureStructure.peutLireLaStructure).toHaveBeenCalledWith(STRUCTURE)
    expect(transaction).toHaveBeenCalledTimes(1)
    expect(nextCache.revalidatePath).toHaveBeenCalledWith('/gouvernance/75/membres/ajouter')
    expect(messages).toStrictEqual(['OK'])
  })
})

const STRUCTURE = 244651
const SIRET = '24465100000011'

const parametres: Parameters<typeof ajouterUnMembreAction>[0] = {
  codeDepartement: '75',
  contacts: {
    aAjouter: [],
    aModifier: [{ email: 'lea.durand@example.com', fonction: 'Directrice', id: 12, nom: 'Durand', prenom: 'Léa' }],
    aSupprimer: [13],
  },
  entreprise: {
    adresse: '1 rue de la Paix 75001 Paris',
    categorieJuridiqueCode: '7210',
    categorieJuridiqueUniteLegale: 'Commune',
    codeInsee: '75101',
    codePostal: '75001',
    commune: 'Paris',
    nom: 'Commune de test',
    nomVoie: 'rue de la Paix',
    numeroVoie: '1',
    siret: SIRET,
  },
  path: '/gouvernance/75/membres/ajouter',
}

function etantDonneUneStructureExistante(): void {
  vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
  vi.spyOn(nextCache, 'revalidatePath').mockImplementationOnce(() => undefined)
  vi.spyOn(PrismaUtilisateurRepository.prototype, 'get').mockResolvedValueOnce(
    utilisateurFactory({ codeOrganisation: '75', role: 'Gestionnaire département' })
  )
  vi.spyOn(PrismaGouvernanceRepository.prototype, 'get').mockResolvedValueOnce(gouvernanceFactory())
  vi.spyOn(PrismaStructureRepository.prototype, 'getBySiret').mockResolvedValueOnce(
    Structure.create({
      departementCode: '75',
      identifiantEtablissement: SIRET,
      nom: 'Commune de test',
      uid: { value: STRUCTURE },
    })
  )
}
