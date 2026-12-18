export type StatistiquesFilters = Readonly<{
  au?: string // Date au format YYYY-MM-DD
  beneficiaires?: ReadonlyArray<string> // UUIDs
  communes?: ReadonlyArray<string> // Codes INSEE (5 caractères)
  conseillerNumerique?: boolean // true = dans le dispositif, false = hors dispositif
  departements?: ReadonlyArray<string> // Codes département (1-3 caractères)
  // Périmètre d'une structure co-porteuse : activités localisées dans ces départements OU de cette structure employeuse
  departementsOuStructureEmployeuse?: Readonly<{ departements: ReadonlyArray<string>; structureEmployeuse: number }>
  du?: string // Date au format YYYY-MM-DD
  lieux?: ReadonlyArray<string> // UUIDs
  mediateurs?: ReadonlyArray<string> // UUIDs
  structuresEmployeuses?: ReadonlyArray<string> // ids main (SGN) des structures employeuses
  tags?: ReadonlyArray<string> // UUIDs coop.tags (OU : au moins un des tags)
  thematiqueAdministratives?: ReadonlyArray<string> // clés PascalCase des thématiques démarches administratives
  thematiqueNonAdministratives?: ReadonlyArray<string> // clés PascalCase des thématiques médiation numérique
  types?: ReadonlyArray<'Collectif' | 'Demarche' | 'Individuel'>
}>

export type StatistiquesCoopReadModel = Readonly<{
  accompagnementsParJour: ReadonlyArray<
    Readonly<{
      count: number
      label: string
    }>
  >
  accompagnementsParMois: ReadonlyArray<
    Readonly<{
      count: number
      label: string
    }>
  >
  activites: Readonly<{
    durees: ReadonlyArray<StatistiqueItem>
    materiels: ReadonlyArray<StatistiqueItem>
    // Tags partagés (coordinations/structures) uniquement ; value = id du tag
    tags: ReadonlyArray<StatistiqueItem>
    thematiques: ReadonlyArray<StatistiqueItem>
    thematiquesDemarches: ReadonlyArray<StatistiqueItem>
    // Somme des participations (accompagnements), pas le nombre d'activités : cf. totaux.activites.total
    totalAccompagnements: number
    typeActivites: ReadonlyArray<StatistiqueItem>
    typeLieu: ReadonlyArray<StatistiqueItem>
  }>
  beneficiaires: Readonly<{
    genres: ReadonlyArray<StatistiqueItem>
    statutsSocial: ReadonlyArray<StatistiqueItem>
    total: number
    trancheAges: ReadonlyArray<StatistiqueItem>
  }>
  totaux: Readonly<{
    accompagnements: Readonly<{
      collectifs: Readonly<{
        proportion: number
        total: number
      }>
      demarches: Readonly<{
        proportion: number
        total: number
      }>
      individuels: Readonly<{
        proportion: number
        total: number
      }>
      total: number
    }>
    activites: Readonly<{
      collectifs: Readonly<{
        participants: number
        proportion: number
        total: number
      }>
      demarches: Readonly<{
        proportion: number
        total: number
      }>
      individuels: Readonly<{
        proportion: number
        total: number
      }>
      total: number
    }>
    beneficiaires: Readonly<{
      anonymes: number
      nouveaux: number
      suivis: number
      total: number
    }>
  }>
}>

export interface StatistiquesCoopLoader {
  recupererStatistiques(filtres?: StatistiquesFilters): Promise<StatistiquesCoopReadModel>
}

type StatistiqueItem = Readonly<{
  count: number
  label: string
  proportion: number
  value: string
}>
