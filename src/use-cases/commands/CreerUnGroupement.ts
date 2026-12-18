import { CommandHandler, ResultAsync } from '../CommandHandler'
import { TypeGroupement } from './RattacherUneStructureAUnReseau'

// Un administrateur crée un groupement depuis MIN (#2464, lot 2). Le nom est obligatoire et unique (RG7).
// La structure de rattachement est facultative pour les deux types et ne fait pas entrer la structure dans le
// réseau (RG9). Un hub a un territoire obligatoire : régions et départements, mélangés librement (RG10) ;
// un grand réseau n'en a pas, ses structures s'ajoutent ensuite (RG10 bis). L'unicité du nom est contrôlée par le
// repository au moment de l'écriture : deux créations simultanées du même nom n'en laissent passer qu'une.
export class CreerUnGroupement implements CommandHandler<GroupementACreer, CreerUnGroupementFailure> {
  readonly #repository: GroupementRepository

  constructor(repository: GroupementRepository) {
    this.#repository = repository
  }

  async handle({
    nom,
    structureDeRattachementId,
    territoire,
    type,
  }: GroupementACreer): ResultAsync<CreerUnGroupementFailure> {
    const nomNettoye = nom.trim()
    if (nomNettoye === '') {
      return 'nomObligatoire'
    }

    const territoireSansDoublon = {
      departements: [...new Set(territoire.departements)],
      regions: [...new Set(territoire.regions)],
    }
    const aUnTerritoire = territoireSansDoublon.departements.length + territoireSansDoublon.regions.length > 0
    if (type === 'hub' && !aUnTerritoire) {
      return 'territoireObligatoire'
    }
    if (type === 'grand_reseau' && aUnTerritoire) {
      return 'territoireReserveAuxHubs'
    }

    if (structureDeRattachementId !== null && !(await this.#repository.structureExiste(structureDeRattachementId))) {
      return 'structureIntrouvable'
    }

    const cree = await this.#repository.creerSiNomLibre({
      nom: nomNettoye,
      structureDeRattachementId,
      territoire: territoireSansDoublon,
      type,
    })

    return cree ? 'OK' : 'nomDejaPris'
  }
}

export interface GroupementRepository {
  // Crée le groupement et son territoire dans une même transaction, si aucun groupement ne porte déjà ce nom
  // (majuscules, accents, tirets et apostrophes ignorés). Renvoie false sinon, sans rien écrire.
  creerSiNomLibre(groupement: GroupementACreer): Promise<boolean>
  // Structure administrative non supprimée.
  structureExiste(structureId: number): Promise<boolean>
}

export type CreerUnGroupementFailure =
  'nomDejaPris' | 'nomObligatoire' | 'structureIntrouvable' | 'territoireObligatoire' | 'territoireReserveAuxHubs'

export type GroupementACreer = Readonly<{
  nom: string
  structureDeRattachementId: null | number
  territoire: TerritoireDuGroupement
  type: TypeGroupement
}>

type TerritoireDuGroupement = Readonly<{
  departements: ReadonlyArray<string>
  regions: ReadonlyArray<string>
}>
