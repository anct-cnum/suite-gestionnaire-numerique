import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { GET } from './route'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaStructuresEmployeusesCoopLoader } from '@/gateways/PrismaStructuresEmployeusesCoopLoader'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import * as resoudreContexteModule from '@/use-cases/queries/ResoudreContexte'
import { Contexte } from '@/use-cases/queries/ResoudreContexte'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'

describe('route /api/statistiques/structures-employeuses', () => {
  it('recherche dans le périmètre d’une structure co-porteuse : sa structure et les départements co-portés', async () => {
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
    const rechercher = vi.spyOn(PrismaStructuresEmployeusesCoopLoader.prototype, 'rechercher').mockResolvedValueOnce([])

    // WHEN
    await GET({ nextUrl: { searchParams: new URLSearchParams('q=ga') } } as unknown as NextRequest)

    // THEN
    expect(rechercher).toHaveBeenCalledWith('ga', { codesCoportes: ['05'], id: 42, type: 'structure_et_departements' })
  })
})
