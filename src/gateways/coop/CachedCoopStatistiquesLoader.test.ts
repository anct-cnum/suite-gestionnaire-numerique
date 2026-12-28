import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CachedCoopStatistiquesLoader } from './CachedCoopStatistiquesLoader'
import { StatistiquesCoopLoader, StatistiquesCoopReadModel } from '@/use-cases/queries/RecupererStatistiquesCoop'

describe('cache des statistiques coop', () => {
  beforeEach(() => {
    CachedCoopStatistiquesLoader.viderCache()
  })

  it('partage une seule lecture entre deux demandes simultanées identiques', async () => {
    // GIVEN
    const recupererStatistiques = vi
      .fn<StatistiquesCoopLoader['recupererStatistiques']>()
      .mockResolvedValue(statistiques)

    // WHEN : une instance par requête HTTP, comme dans les pages
    const resultats = await Promise.all([
      new CachedCoopStatistiquesLoader({ recupererStatistiques }).recupererStatistiques({ departements: ['75'] }),
      new CachedCoopStatistiquesLoader({ recupererStatistiques }).recupererStatistiques({ departements: ['75'] }),
    ])

    // THEN
    expect(recupererStatistiques).toHaveBeenCalledTimes(1)
    expect(resultats).toStrictEqual([statistiques, statistiques])
  })

  it('lit séparément deux demandes simultanées dont les filtres diffèrent', async () => {
    // GIVEN
    const recupererStatistiques = vi
      .fn<StatistiquesCoopLoader['recupererStatistiques']>()
      .mockResolvedValue(statistiques)
    const loader = new CachedCoopStatistiquesLoader({ recupererStatistiques })

    // WHEN
    await Promise.all([
      loader.recupererStatistiques({ departements: ['75'] }),
      loader.recupererStatistiques({ departements: ['69'] }),
    ])

    // THEN
    expect(recupererStatistiques).toHaveBeenCalledTimes(2)
  })

  it('transmet l’échec aux demandes simultanées puis réessaie à la demande suivante', async () => {
    // GIVEN
    const recupererStatistiques = vi
      .fn<StatistiquesCoopLoader['recupererStatistiques']>()
      .mockRejectedValueOnce(new Error('base indisponible'))
      .mockResolvedValueOnce(statistiques)
    const loader = new CachedCoopStatistiquesLoader({ recupererStatistiques })

    // WHEN
    const echecs = await Promise.allSettled([loader.recupererStatistiques(), loader.recupererStatistiques()])
    const resultat = await loader.recupererStatistiques()

    // THEN
    expect(echecs.map(({ status }) => status)).toStrictEqual(['rejected', 'rejected'])
    expect(resultat).toStrictEqual(statistiques)
    expect(recupererStatistiques).toHaveBeenCalledTimes(2)
  })

  it('sert depuis le cache une demande identique faite après la lecture', async () => {
    // GIVEN
    const recupererStatistiques = vi
      .fn<StatistiquesCoopLoader['recupererStatistiques']>()
      .mockResolvedValue(statistiques)
    const loader = new CachedCoopStatistiquesLoader({ recupererStatistiques })
    await loader.recupererStatistiques({ au: '2025-03-31', du: '2025-03-01' })

    // WHEN
    const resultat = await loader.recupererStatistiques({ au: '2025-03-31', du: '2025-03-01' })

    // THEN
    expect(resultat).toStrictEqual(statistiques)
    expect(recupererStatistiques).toHaveBeenCalledTimes(1)
  })
})

const statistiques: StatistiquesCoopReadModel = {
  accompagnementsParJour: [],
  accompagnementsParMois: [],
  activites: {
    durees: [],
    materiels: [],
    tags: [],
    thematiques: [],
    thematiquesDemarches: [],
    totalAccompagnements: 0,
    typeActivites: [],
    typeLieu: [],
  },
  beneficiaires: { genres: [], statutsSocial: [], total: 0, trancheAges: [] },
  totaux: {
    accompagnements: {
      collectifs: { proportion: 0, total: 0 },
      demarches: { proportion: 0, total: 0 },
      individuels: { proportion: 0, total: 0 },
      total: 0,
    },
    activites: {
      collectifs: { participants: 0, proportion: 0, total: 0 },
      demarches: { proportion: 0, total: 0 },
      individuels: { proportion: 0, total: 0 },
      total: 0,
    },
    beneficiaires: { anonymes: 0, suivis: 0, total: 0 },
  },
}
