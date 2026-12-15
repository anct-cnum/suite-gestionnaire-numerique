import { Contexte } from '@/use-cases/queries/ResoudreContexte'

type MenuItem = Readonly<{
  ariaControls?: string
  customIcon?: string
  icon?: string
  label: string
  sousMenus?: ReadonlyArray<SousMenuItem>
  url(contexte: Contexte): string
  visible?(contexte: Contexte): boolean
}>

type Section = Readonly<{
  menus: ReadonlyArray<MenuItem>
  titre: string
}>

type SousMenuItem = Readonly<{
  label: string
  url(contexte: Contexte): string
}>

const sectionTableauDeBord: Section = {
  menus: [
    {
      icon: 'dashboard-3-line',
      label: 'Tableau de bord',
      url: () => '/tableau-de-bord',
    },
  ],
  titre: '',
}

const menuMonEquipe: MenuItem = {
  icon: 'team-line',
  label: 'Mon équipe',
  url: () => '/mes-utilisateurs',
}

const menuMaStructure: MenuItem = {
  icon: 'building-line',
  label: 'Ma structure',
  url: (contexte) => `/structure/${contexte.idStructure()}`,
}

const menuMaStructureNonIdentifiee: MenuItem = {
  icon: 'building-line',
  label: 'Ma structure',
  url: () => '/ma-structure-non-identifiee',
}

const sectionBetaTesteur: Section = {
  menus: [
    {
      icon: 'building-line',
      label: 'Structures administratives',
      url: () => '/liste-structures-administratives',
    },
    {
      icon: 'map-pin-2-line',
      label: 'Appariements de lieux',
      url: () => '/appariements-lieux',
    },
  ],
  titre: 'DÉVELOPPEUR',
}

const sectionRapportsEtStatistiques: Section = {
  menus: [
    {
      icon: 'file-text-line',
      label: 'Rapports',
      url: () => '/rapports',
      visible: (contexte) => contexte.aCesRoles('administrateur_dispositif'),
    },
    {
      icon: 'line-chart-line',
      label: 'Statistiques',
      url: () => '/statistiques',
    },
  ],
  titre: 'RAPPORTS ET STATISTIQUES',
}

export function sectionsParContexte(contexte: Contexte, avecMesureImpact = false): ReadonlyArray<Section> {
  const sections: Array<Section> = [sectionTableauDeBord, sectionOrganisationParContexte(contexte)]

  sections.push(sectionPilotageParContexte(contexte, avecMesureImpact))

  sections.push(sectionRapportsEtStatistiques)

  if (contexte.isBetaTesteur) {
    sections.push(sectionBetaTesteur)
  }

  return sections
}

function sectionOrganisationParContexte(contexte: Contexte): Section {
  const menus: Array<MenuItem> = []
  if (contexte.idStructure() !== 0) {
    menus.push(menuMaStructure)
  } else if (contexte.aCesRoles('gestionnaire_departement')) {
    menus.push(menuMaStructureNonIdentifiee)
  }
  menus.push(menuMonEquipe)
  return { menus, titre: 'ORGANISATION' }
}

function menuGouvernanceParContexte(contexte: Contexte): MenuItem | undefined {
  // Espace groupement (#2372, RG14 ; #2440) : masqué tant que le gestionnaire n'a pas de structure de
  // rattachement, car il ne peut alors être lié à aucune gouvernance.
  if (contexte.aCesRoles('gestionnaire_groupement')) {
    if (contexte.idStructure() === 0) {
      return undefined
    }
    return {
      icon: 'compass-3-line',
      label: 'Gouvernances',
      url: () => '/gouvernances/list',
    }
  }

  if (contexte.aCesRoles('administrateur_dispositif')) {
    return {
      icon: 'compass-3-line',
      label: 'Gouvernances',
      url: () => '/gouvernances',
    }
  }

  const nb = contexte.nbGouvernances()
  if (nb === 0) {
    return undefined
  }
  if (nb === 1) {
    return {
      ariaControls: 'fr-sidemenu-gouvernance',
      icon: 'compass-3-line',
      label: 'Gouvernance',
      sousMenus: [
        {
          label: 'Membres',
          url: (ctx) => `/gouvernance/${ctx.codeTerritoire()}/membres`,
        },
        {
          label: 'Feuilles de route',
          url: (ctx) => `/gouvernance/${ctx.codeTerritoire()}/feuilles-de-route`,
        },
      ],
      url: (ctx) => `/gouvernance/${ctx.codeTerritoire()}`,
    }
  }

  return {
    icon: 'compass-3-line',
    label: 'Gouvernances',
    url: () => '/gouvernances/list',
  }
}

function sectionPilotageParContexte(contexte: Contexte, avecMesureImpact: boolean): Section {
  const menus: Array<MenuItem> = []

  const menuGouvernance = menuGouvernanceParContexte(contexte)
  if (menuGouvernance !== undefined) {
    menus.push(menuGouvernance)
  }

  const nb = contexte.nbGouvernances()
  const estAdmin = contexte.aCesRoles('administrateur_dispositif')

  if (estAdmin) {
    menus.push({
      icon: 'group-line',
      label: 'Aidants et médiateurs',
      url: () => '/aidants-mediateurs',
    })
    menus.push({
      icon: 'map-pin-2-line',
      label: "Lieux d'inclusion",
      url: () => '/lieux-inclusion',
    })
  } else if (nb === 1 && !contexte.estGestionnaireStructureSansCoportage()) {
    menus.push({
      icon: 'group-line',
      label: 'Aidants et médiateurs',
      url: (ctx) => `/gouvernance/${ctx.codeTerritoire()}/aidants-mediateurs`,
    })
    menus.push({
      icon: 'map-pin-2-line',
      label: "Lieux d'inclusion",
      url: () => '/liste-lieux-inclusion',
    })
  } else {
    menus.push({
      icon: 'group-line',
      label: 'Aidants et médiateurs',
      url: () => '/liste-aidants-mediateurs',
    })
    menus.push({
      icon: 'map-pin-2-line',
      label: "Lieux d'inclusion",
      url: () => '/liste-lieux-inclusion',
    })
  }

  if (!contexte.estGestionnaireStructureSansCoportage()) {
    menus.push({
      icon: 'building-line',
      label: 'Structures',
      url: () => '/liste-structures',
    })
  }

  // Administration des hubs et grands réseaux, et des doublons de structures (#2399).
  if (estAdmin) {
    menus.push({
      icon: 'community-line',
      label: 'Groupements',
      url: () => '/groupements',
    })
    menus.push({
      icon: 'git-merge-line',
      label: 'Doublons de structures',
      url: () => '/structures-doublons',
    })
  }

  menus.push({
    customIcon: `${process.env.NEXT_PUBLIC_HOST}/conum-full.svg`,
    label: 'Suivi des postes CoNum',
    url: () => '/postes-conseiller-numerique',
  })

  // Seulement pour les personnes rattachées à une structure qui porte une campagne
  if (avecMesureImpact) {
    menus.push({
      icon: 'line-chart-line',
      label: "Mesure d'impact",
      url: () => '/mesure-impact',
    })
  }

  return { menus, titre: estAdmin ? 'ADMINISTRATION' : 'PILOTAGE' }
}
