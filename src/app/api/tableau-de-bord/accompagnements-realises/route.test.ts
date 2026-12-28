import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { GET } from './route'
import * as lectureStructure from '@/app/api/actions/shared/peutLireLaStructure'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import * as fetchAccompagnementsRealisesModule from '@/use-cases/queries/fetchAccompagnementsRealises'

describe('route /api/tableau-de-bord/accompagnements-realises', () => {
  it("retourne une erreur 403 quand l'utilisateur n'est pas authentifié", async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce(null)
    const req = { nextUrl: { searchParams: new URLSearchParams() } } as unknown as NextRequest

    // WHEN
    const result = await GET(req)

    // THEN
    expect(result.status).toBe(403)
  })

  it('retourne les accompagnements du territoire demandé', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    const resultat = { nombreTotal: 42, repartitionMensuelle: [{ mois: 'Jan.', nombre: 7 }] }
    const spy = vi
      .spyOn(fetchAccompagnementsRealisesModule, 'fetchAccompagnementsRealises')
      .mockResolvedValueOnce(resultat)
    const searchParams = new URLSearchParams('territoire=06')
    const req = { nextUrl: { searchParams } } as unknown as NextRequest

    // WHEN
    const result = await GET(req)

    // THEN
    expect(spy).toHaveBeenCalledWith({ code: '06', type: 'departement' })
    expect(result.status).toBe(200)
    await expect(result.json()).resolves.toStrictEqual(resultat)
  })

  it("utilise France par défaut quand le territoire n'est pas précisé", async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    const spy = vi
      .spyOn(fetchAccompagnementsRealisesModule, 'fetchAccompagnementsRealises')
      .mockResolvedValueOnce({ nombreTotal: 0, repartitionMensuelle: [] })
    const req = { nextUrl: { searchParams: new URLSearchParams() } } as unknown as NextRequest

    // WHEN
    await GET(req)

    // THEN
    expect(spy).toHaveBeenCalledWith({ type: 'national' })
  })

  it("retourne les accompagnements de la structure quand l'utilisateur peut la lire", async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    const peutLire = vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(true)
    const resultat = { nombreTotal: 12, repartitionMensuelle: [{ mois: 'Jan.', nombre: 12 }] }
    const spy = vi
      .spyOn(fetchAccompagnementsRealisesModule, 'fetchAccompagnementsRealisesParStructure')
      .mockResolvedValueOnce(resultat)
    const req = { nextUrl: { searchParams: new URLSearchParams('structureId=42') } } as unknown as NextRequest

    // WHEN
    const result = await GET(req)

    // THEN
    expect(peutLire).toHaveBeenCalledWith(42)
    expect(spy).toHaveBeenCalledWith(42, expect.any(Date))
    expect(result.status).toBe(200)
    await expect(result.json()).resolves.toStrictEqual(resultat)
  })

  it("retourne une erreur 403 sans lire les accompagnements quand l'utilisateur ne peut pas lire la structure", async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    vi.spyOn(lectureStructure, 'peutLireLaStructure').mockResolvedValueOnce(false)
    const spy = vi.spyOn(fetchAccompagnementsRealisesModule, 'fetchAccompagnementsRealisesParStructure')
    const req = { nextUrl: { searchParams: new URLSearchParams('structureId=42') } } as unknown as NextRequest

    // WHEN
    const result = await GET(req)

    // THEN
    expect(spy).not.toHaveBeenCalled()
    expect(result.status).toBe(403)
    await expect(result.json()).resolves.toStrictEqual({
      message: 'Vous n’avez pas accès à cette structure',
      type: 'error',
    })
  })

  it("retourne une erreur 403 quand l'identifiant de structure est invalide", async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
    const peutLire = vi.spyOn(lectureStructure, 'peutLireLaStructure')
    const spy = vi.spyOn(fetchAccompagnementsRealisesModule, 'fetchAccompagnementsRealisesParStructure')
    const req = { nextUrl: { searchParams: new URLSearchParams('structureId=abc') } } as unknown as NextRequest

    // WHEN
    const result = await GET(req)

    // THEN
    expect(peutLire).not.toHaveBeenCalled()
    expect(spy).not.toHaveBeenCalled()
    expect(result.status).toBe(403)
    await expect(result.json()).resolves.toStrictEqual({
      message: 'Vous n’avez pas accès à cette structure',
      type: 'error',
    })
  })
})
