import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { GET } from './route'
import * as statistiquesServeur from '@/app/(connecte)/(avec-menu)/(default)/statistiques/statistiquesServeur'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import * as resoudreContexteModule from '@/use-cases/queries/ResoudreContexte'
import { Contexte } from '@/use-cases/queries/ResoudreContexte'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'

describe('route /api/export/statistiques-xlsx', () => {
  it('exporte les statistiques d’une structure co-porteuse sur le même périmètre que la page : sa structure et les départements co-portés', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
    vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce({} as UnUtilisateurReadModel)
    vi.spyOn(resoudreContexteModule, 'resoudreContexte').mockResolvedValueOnce(
      new Contexte('gestionnaire_structure', [
        { code: '42', type: 'structure' },
        { code: '05', type: 'coporteur' },
        { code: '26', type: 'membre' },
      ])
    )
    const recuperer = vi
      .spyOn(statistiquesServeur, 'recupererStatistiques')
      .mockResolvedValueOnce({ message: 'erreur', type: 'error' })

    // WHEN
    const reponse = await GET({
      nextUrl: { searchParams: new URLSearchParams() },
    } as unknown as NextRequest)

    // THEN
    expect(reponse.status).toBe(500)
    expect(recuperer.mock.calls[0]?.[0].scopeFiltre).toStrictEqual({
      codesCoportes: ['05'],
      id: 42,
      type: 'structure_et_departements',
    })
  })
})
