import { describe, expect, it, vi } from 'vitest'

import { GET } from './route'

describe('route /api/version', () => {
  it('retourne 200 et le SHA du commit déployé fourni par Scalingo', async () => {
    // GIVEN
    vi.stubEnv('CONTAINER_VERSION', 'ef383c7f9a1b2c3d4e5f60718293a4b5c6d7e8f9')

    // WHEN
    const result = GET()

    // THEN
    expect(result.status).toBe(200)
    expect(result.headers.get('cache-control')).toBe('no-store')
    await expect(result.json()).resolves.toStrictEqual({ version: 'ef383c7f9a1b2c3d4e5f60718293a4b5c6d7e8f9' })
  })

  it.each([
    { intention: 'absente', valeur: undefined },
    { intention: 'vide', valeur: '' },
  ])('retourne la version dev quand la variable de Scalingo est $intention (local)', async ({ valeur }) => {
    // GIVEN
    vi.stubEnv('CONTAINER_VERSION', valeur)

    // WHEN
    const result = GET()

    // THEN
    expect(result.status).toBe(200)
    expect(result.headers.get('cache-control')).toBe('no-store')
    await expect(result.json()).resolves.toStrictEqual({ version: 'dev' })
  })
})
