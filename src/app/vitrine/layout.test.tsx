import { render, screen } from '@testing-library/react'
import { PathnameContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime'
import { describe, expect, it } from 'vitest'

import VitrineLayout from './layout'

describe('gabarit des pages de la vitrine', () => {
  it('les zones d’en-tête, de contenu principal et de pied de page portent explicitement leur rôle (RGAA 12.6)', () => {
    // WHEN
    render(
      <PathnameContext.Provider value="/">
        <VitrineLayout>
          <p>Contenu</p>
        </VitrineLayout>
      </PathnameContext.Provider>
    )

    // THEN
    expect(screen.getByRole('banner')).toHaveAttribute('role', 'banner')
    expect(screen.getByRole('main')).toHaveAttribute('role', 'main')
    expect(screen.getByRole('contentinfo')).toHaveAttribute('role', 'contentinfo')
    expect(screen.getByRole('navigation', { name: 'Accès rapide' })).toHaveAttribute('role', 'navigation')
  })
})
