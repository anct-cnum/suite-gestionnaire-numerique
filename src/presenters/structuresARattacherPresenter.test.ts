import { describe, expect, it } from 'vitest'

import { structuresARattacherPresenter } from './structuresARattacherPresenter'
import { StructureARattacherReadModel } from '@/use-cases/queries/RechercherLesStructuresARattacher'

describe('structures à rattacher presenter', () => {
  it('présente une structure libre : localisation, lien SIRET vers l’annuaire des entreprises et récapitulatif', () => {
    // WHEN
    const viewModel = structuresARattacherPresenter({ aDAutresResultats: false, structures: [structure({})] })

    // THEN
    expect(viewModel).toStrictEqual({
      annonce: '1 structure trouvée',
      structures: [
        {
          adresse: '172 B RTE DE LENS 62223 Sainte-Catherine',
          contactReferent: { email: 'didier.durand@example.com', nomEtFonction: 'Didier Durand, Directeur' },
          estSelectionnable: true,
          id: 7,
          identifiant: {
            libelle: '79227291600034',
            lien: 'https://annuaire-entreprises.data.gouv.fr/etablissement/79227291600034',
          },
          localisation: 'Sainte-Catherine (62) · SIRET 792 272 916 00034',
          mention: null,
          nom: 'Croix-Rouge française · Délégation du Pas-de-Calais',
          typologie: 'Association',
        },
      ],
    })
  })

  it.each([
    { mention: 'Déjà dans votre réseau', rattachement: 'monReseau' as const },
    { mention: 'Déjà rattachée à un autre réseau', rattachement: 'autreReseau' as const },
  ])('une structure $rattachement n’est pas sélectionnable et porte sa mention', ({ mention, rattachement }) => {
    // WHEN
    const viewModel = structuresARattacherPresenter({
      aDAutresResultats: false,
      structures: [structure({ rattachement })],
    })

    // THEN
    expect(viewModel.structures[0]).toMatchObject({ estSelectionnable: false, mention })
  })

  it('un RIDET (Nouvelle-Calédonie) s’affiche sans lien, faute de couverture par l’annuaire des entreprises', () => {
    // WHEN
    const viewModel = structuresARattacherPresenter({
      aDAutresResultats: false,
      structures: [structure({ ridet: '1234567', siret: null })],
    })

    // THEN
    expect(viewModel.structures[0]).toMatchObject({
      identifiant: { libelle: '1234567', lien: null },
      localisation: 'Sainte-Catherine (62) · RIDET 1234567',
    })
  })

  it('une information manquante vaut « Non renseigné »', () => {
    // WHEN
    const viewModel = structuresARattacherPresenter({
      aDAutresResultats: false,
      structures: [structure({ adresse: null, contactReferent: null, ridet: null, siret: null, typologie: null })],
    })

    // THEN
    expect(viewModel.structures[0]).toMatchObject({
      adresse: 'Non renseigné',
      contactReferent: null,
      identifiant: null,
      localisation: '',
      typologie: 'Non renseigné',
    })
  })

  it.each([
    { intention: 'vide', nom: '' },
    { intention: 'fait d’espaces', nom: '   ' },
  ])('une structure au nom $intention n’affiche jamais une ligne de nom vide', ({ nom }) => {
    // WHEN
    const viewModel = structuresARattacherPresenter({ aDAutresResultats: false, structures: [structure({ nom })] })

    // THEN
    expect(viewModel.structures[0].nom).toBe('Nom non renseigné')
  })

  it('un contact référent sans fonction est présenté par son seul nom', () => {
    // WHEN
    const viewModel = structuresARattacherPresenter({
      aDAutresResultats: false,
      structures: [
        structure({ contactReferent: { email: 'anne@example.com', fonction: '', nom: 'Martin', prenom: 'Anne' } }),
      ],
    })

    // THEN
    expect(viewModel.structures[0].contactReferent).toStrictEqual({
      email: 'anne@example.com',
      nomEtFonction: 'Anne Martin',
    })
  })

  it.each([
    { aDAutresResultats: false, annonce: '3 structures trouvées', nombre: 3 },
    {
      aDAutresResultats: true,
      annonce: 'Plus de 10 structures trouvées : précisez votre recherche.',
      nombre: 10,
    },
    {
      aDAutresResultats: false,
      annonce: 'Aucune structure trouvée. Vérifiez le nom, le SIRET ou la commune.',
      nombre: 0,
    },
  ])('annonce le nombre de structures trouvées : $annonce', ({ aDAutresResultats, annonce, nombre }) => {
    // WHEN
    const viewModel = structuresARattacherPresenter({
      aDAutresResultats,
      structures: Array.from({ length: nombre }, (_, index) => structure({ id: index + 1 })),
    })

    // THEN
    expect(viewModel.annonce).toBe(annonce)
  })
})

function structure(override: Partial<StructureARattacherReadModel>): StructureARattacherReadModel {
  return {
    adresse: { codePostal: '62223', commune: 'Sainte-Catherine', departement: '62', voie: '172 B RTE DE LENS' },
    contactReferent: { email: 'didier.durand@example.com', fonction: 'Directeur', nom: 'Durand', prenom: 'Didier' },
    id: 7,
    nom: 'Croix-Rouge française · Délégation du Pas-de-Calais',
    rattachement: 'libre',
    ridet: null,
    siret: '79227291600034',
    typologie: 'Association',
    ...override,
  }
}
