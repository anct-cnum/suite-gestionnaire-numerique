import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import pageFicheAidant from './page'
import * as lectureAidant from '@/app/api/actions/shared/peutLireLAidant'
import PrismaAidantDetailsLoader from '@/gateways/AidantDetailsLoader'

describe('page fiche aidant', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('refuse la fiche d’un aidant hors du périmètre de l’utilisateur, sans la charger', async () => {
    // GIVEN
    vi.stubEnv('__NEXT_EXPERIMENTAL_AUTH_INTERRUPTS', 'true')
    vi.spyOn(lectureAidant, 'peutLireLAidant').mockResolvedValueOnce(false)
    const findById = vi.spyOn(PrismaAidantDetailsLoader.prototype, 'findById')

    // WHEN
    const page = pageFicheAidant({ params: Promise.resolve({ id: '4321' }) })

    // THEN
    await expect(page).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;403' })
    expect(lectureAidant.peutLireLAidant).toHaveBeenCalledWith('4321')
    expect(findById).not.toHaveBeenCalled()
  })

  it('charge la fiche d’un aidant lisible par l’utilisateur', async () => {
    // GIVEN
    vi.spyOn(lectureAidant, 'peutLireLAidant').mockResolvedValueOnce(true)
    const findById = vi
      .spyOn(PrismaAidantDetailsLoader.prototype, 'findById')
      .mockResolvedValueOnce({ message: 'Personne non trouvée', type: 'error' })

    // WHEN
    render(await pageFicheAidant({ params: Promise.resolve({ id: '4321' }) }))

    // THEN
    expect(findById).toHaveBeenCalledWith('4321')
    expect(screen.getByText('Personne non trouvée')).toBeInTheDocument()
  })
})
