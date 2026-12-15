import { NextRequest } from 'next/server'
import { describe, expect, it, vi } from 'vitest'

import { GET } from './route'
import * as ssoGateway from '@/gateways/NextAuthAuthentificationGateway'
import { PrismaUtilisateurLoader } from '@/gateways/PrismaUtilisateurLoader'
import { RecupererLesReponses } from '@/use-cases/mesure-impact/RecupererLesReponses'
import { utilisateurReadModelFactory } from '@/use-cases/testHelper'

describe('route de l’export CSV des réponses, une ligne par répondant', () => {
  it('refuse une personne non connectée', async () => {
    // GIVEN
    vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce(null)

    // WHEN
    const reponse = await GET(requete(''), parametres)

    // THEN
    expect(reponse.status).toBe(401)
  })

  it('donne à une personne de la structure qui porte la campagne le CSV des réponses filtrées', async () => {
    // GIVEN
    connecter()
    vi.spyOn(RecupererLesReponses.prototype, 'handle').mockResolvedValueOnce({
      campagne: { identifiantPublic: 'sicoval' },
      filtres: { canal: 'papier' },
      questions: [{ code: 'q26', partie: 'vous', titre: 'Votre code postal ?', type: 'code-postal' }],
      reponses: [{ canal: 'papier', contenu: { q26: { valeur: '31670' } }, mois: '2026-11' }],
    })

    // WHEN
    const reponse = await GET(requete('?canal=papier&codePostal=abc'), parametres)

    // THEN
    expect(RecupererLesReponses.prototype.handle).toHaveBeenCalledWith({
      filtres: { canal: 'papier' },
      identifiantPublic: 'sicoval',
      structureId: 42,
    })
    expect(reponse.status).toBe(200)
    expect(reponse.headers.get('Content-Type')).toBe('text/csv; charset=utf-8')
    expect(reponse.headers.get('Content-Disposition')).toBe('attachment; filename="reponses-sicoval-papier.csv"')
    // Le BOM, que `text()` retirerait, fait lire l'UTF-8 au tableur
    expect(Buffer.from(await reponse.arrayBuffer()).toString('utf8')).toBe(
      '﻿Mois,Canal,1. Votre code postal ?\n2026-11,Papier,31670'
    )
  })

  it.each([
    { intention: 'refuse une personne d’une autre structure', resultat: 'accesRefuse' as const, statut: 403 },
    { intention: 'ne trouve pas une campagne inconnue', resultat: null, statut: 404 },
  ])('$intention', async ({ resultat, statut }) => {
    // GIVEN
    connecter()
    vi.spyOn(RecupererLesReponses.prototype, 'handle').mockResolvedValueOnce(resultat)

    // WHEN
    const reponse = await GET(requete(''), parametres)

    // THEN
    expect(reponse.status).toBe(statut)
  })
})

function requete(recherche: string): NextRequest {
  return new NextRequest(`http://localhost/mesure-impact/sicoval/resultats/reponses/csv${recherche}`)
}

const parametres = { params: Promise.resolve({ identifiantPublic: 'sicoval' }) }

function connecter(): void {
  vi.spyOn(ssoGateway, 'getSession').mockResolvedValueOnce({ user: {} as ssoGateway.Profile })
  vi.spyOn(ssoGateway, 'getSessionUtilisateurId').mockResolvedValueOnce(1)
  vi.spyOn(PrismaUtilisateurLoader.prototype, 'findById').mockResolvedValueOnce(
    utilisateurReadModelFactory({ isBetaTesteur: false, structureId: 42 })
  )
}
