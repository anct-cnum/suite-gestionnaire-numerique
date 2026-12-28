import { NextRequest, NextResponse } from 'next/server'

import { peutLireLaStructure } from '@/app/api/actions/shared/peutLireLaStructure'
import { ErrorViewModel } from '@/components/shared/ErrorViewModel'
import { getSession } from '@/gateways/NextAuthAuthentificationGateway'
import {
  AccompagnementsRealisesResult,
  fetchAccompagnementsRealises,
  fetchAccompagnementsRealisesParStructure,
} from '@/use-cases/queries/fetchAccompagnementsRealises'

export async function GET(
  request: NextRequest
): Promise<NextResponse<AccompagnementsRealisesResult | ErrorViewModel | null>> {
  const session = await getSession()
  if (!session) {
    return NextResponse.json(null, { status: 403 })
  }

  const structureIdParam = request.nextUrl.searchParams.get('structureId')
  if (structureIdParam !== null) {
    const structureId = Number.parseInt(structureIdParam, 10)
    if (Number.isNaN(structureId) || !(await peutLireLaStructure(structureId))) {
      return NextResponse.json({ message: 'Vous n’avez pas accès à cette structure', type: 'error' }, { status: 403 })
    }

    const resultat = await fetchAccompagnementsRealisesParStructure(structureId, new Date())
    return NextResponse.json(resultat)
  }

  const territoire = request.nextUrl.searchParams.get('territoire') ?? 'France'
  const resultat = await fetchAccompagnementsRealises(
    territoire === 'France' ? { type: 'national' } : { code: territoire, type: 'departement' }
  )

  return NextResponse.json(resultat)
}
