import { describe, expect, it } from 'vitest'

import { modifierLieuInclusionDescriptionAction } from './modifierLieuInclusionDescriptionAction'
import { modifierLieuInclusionInformationsGeneralesAction } from './modifierLieuInclusionInformationsGeneralesAction'
import { modifierLieuInclusionInformationsPratiquesAction } from './modifierLieuInclusionInformationsPratiquesAction'
import { modifierLieuInclusionServicesModaliteAction } from './modifierLieuInclusionServicesModaliteAction'
import { modifierLieuInclusionServicesTypeAccompagnementAction } from './modifierLieuInclusionServicesTypeAccompagnementAction'
import { modifierLieuInclusionServicesTypePublicAction } from './modifierLieuInclusionServicesTypePublicAction'
import { modifierLieuInclusionVisibiliteCartographieAction } from './modifierLieuInclusionVisibiliteCartographieAction'
import { supprimerUnLieuInclusionAction } from './supprimerUnLieuInclusionAction'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaLieuInclusionRepository } from '@/gateways/PrismaLieuInclusionRepository'
import { PrismaRecupererLieuDetailsLoader } from '@/gateways/PrismaRecupererLieuDetailsLoader'
import { ResultAsync } from '@/use-cases/CommandHandler'

// #2427 : `1e2` était lu 1 par le contrôle des droits (parseInt) et 100 par la commande (Number).
// Chaque mutation de lieu refuse désormais une forme non canonique avant tout contrôle ou écriture.
const path = '/lieu/1'
const mutations: ReadonlyArray<readonly [string, (identifiant: string) => ResultAsync<ReadonlyArray<string>>]> = [
  ['description', async (structureId) => modifierLieuInclusionDescriptionAction({ path, structureId })],
  [
    'informations générales',
    async (structureId) =>
      modifierLieuInclusionInformationsGeneralesAction({
        adresse: '1 rue de la Paix 75002 Paris',
        nom: 'Lieu',
        path,
        structureId,
        typologies: ['ACI'],
      }),
  ],
  [
    'informations pratiques',
    async (structureId) => modifierLieuInclusionInformationsPratiquesAction({ path, structureId }),
  ],
  [
    'modalités',
    async (structureId) =>
      modifierLieuInclusionServicesModaliteAction({ fraisACharge: [], modalitesAcces: [], path, structureId }),
  ],
  [
    'types d’accompagnement',
    async (structureId) =>
      modifierLieuInclusionServicesTypeAccompagnementAction({
        modalites: [],
        path,
        structureId,
        thematiques: [],
        typesAccompagnement: [],
      }),
  ],
  [
    'types de public',
    async (structureId) =>
      modifierLieuInclusionServicesTypePublicAction({
        path,
        priseEnChargeSpecifique: [],
        publicsSpecifiquementAdresses: [],
        structureId,
      }),
  ],
  [
    'visibilité cartographie',
    async (lieuId) =>
      modifierLieuInclusionVisibiliteCartographieAction({ lieuId, path, visiblePourCartographie: false }),
  ],
  ['suppression', async (lieuId) => supprimerUnLieuInclusionAction({ lieuId, path })],
]

describe('identifiant de lieu des mutations (#2427)', () => {
  it.each(mutations)('%s : refuse « 1e2 » sans contrôler les droits ni écrire', async (_, muter) => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId')
    vi.spyOn(PrismaRecupererLieuDetailsLoader.prototype, 'recuperer')
    const ecritures = [
      'supprimer',
      'updateDescription',
      'updateInformationsGenerales',
      'updateServicesModalite',
      'updateServicesTypeAccompagnement',
      'updateServicesTypePublic',
      'updateVisibiliteCartographie',
    ].map((methode) => vi.spyOn(PrismaLieuInclusionRepository.prototype, methode as 'supprimer'))

    // WHEN
    const messages = await muter('1e2')

    // THEN
    expect(messages).toContain("L'identifiant du lieu est invalide")
    expect(ssoGateway.getSessionUtilisateurId).not.toHaveBeenCalled()
    expect(PrismaRecupererLieuDetailsLoader.prototype.recuperer).not.toHaveBeenCalled()
    ecritures.forEach((ecriture) => {
      expect(ecriture).not.toHaveBeenCalled()
    })
  })
})
