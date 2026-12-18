import { afterEach, describe, expect, it } from 'vitest'

import pageFicheStructure from './page'
import * as lectureStructure from '@/app/api/actions/shared/peutLireLaStructure'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaMembreLoader } from '@/gateways/PrismaMembreLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { RecupererUneStructure } from '@/use-cases/queries/RecupererUneStructure'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('page fiche structure', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('refuse la fiche d’une structure hors du périmètre de l’utilisateur, sans la charger', async () => {
    // GIVEN
    vi.stubEnv('__NEXT_EXPERIMENTAL_AUTH_INTERRUPTS', 'true')
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(false)
    const handle = vi.spyOn(RecupererUneStructure.prototype, 'handle')

    // WHEN
    const page = pageFicheStructure(parametres('1234'))

    // THEN
    await expect(page).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;403' })
    expect(lectureStructure.peutLireLaStructure).toHaveBeenCalledWith(1234)
    expect(handle).not.toHaveBeenCalled()
  })

  it('charge la fiche d’une structure lisible par l’utilisateur', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(true)
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(utilisateurReadModelFactory())
    vi.spyOn(PrismaMembreLoader.prototype, 'getToutesAppartenancesParStructureId').mockResolvedValue([])
    const handle = vi
      .spyOn(RecupererUneStructure.prototype, 'handle')
      .mockRejectedValueOnce(new Error('chargement de la structure'))

    // WHEN
    const page = pageFicheStructure(parametres('1234'))

    // THEN
    await expect(page).rejects.toThrow('chargement de la structure')
    expect(handle).toHaveBeenCalledWith({ structureId: 1234 })
  })
})

function parametres(structureId: string): Parameters<typeof pageFicheStructure>[0] {
  return { params: Promise.resolve({ structureId }), searchParams: Promise.resolve({}) }
}
