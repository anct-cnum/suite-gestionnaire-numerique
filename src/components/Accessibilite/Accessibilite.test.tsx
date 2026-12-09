import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Accessibilite from './Accessibilite'
import { simulerResizeObserver } from '@/components/testHelper'
import { declarationDuSite } from '@/shared/declarationAccessibilite'

describe('déclaration d’accessibilité', () => {
  beforeEach(() => {
    simulerResizeObserver()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('du site vitrine, établie d’après l’audit d’Arya Access', () => {
    it('présente les rubriques de la déclaration dans l’ordre du modèle', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      expect(intitulesDesTitres(2)).toStrictEqual([
        'État de conformité',
        'Résultats des tests',
        'Contenus non accessibles',
        'Établissement de cette déclaration d’accessibilité',
        'Retour d’information et contact',
        'Voies de recours',
      ])
      expect(intitulesDesTitres(3)).toStrictEqual([
        'Non-conformités',
        "Contenus non soumis à l'obligation d'accessibilité",
        'Technologies utilisées pour la réalisation du site',
        'Environnement de test',
        'Outils pour évaluer l’accessibilité',
        'Pages du site ayant fait l’objet de la vérification de conformité',
      ])
    })

    it('porte sur le site vitrine et le déclare partiellement conforme au RGAA 4.1.2', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      expect(screen.getByText(/^Établie le/).textContent).toBe('Établie le 07/12/2026.')
      const lienSite = screen.getByRole('link', { name: 'https://inclusion-numerique.anct.gouv.fr/' })
      expect(lienSite).toHaveAttribute('href', 'https://inclusion-numerique.anct.gouv.fr/')
      expect(lienSite).toOpenInNewTab('https://inclusion-numerique.anct.gouv.fr/')
      expect(screen.getByRole('region', { name: 'État de conformité' }).textContent).toBe(
        'État de conformité' +
          "Inclusion Numérique est partiellement conforme avec le référentiel général d'amélioration de " +
          "l'accessibilité (RGAA) version 4.1.2 en raison des non-conformités énumérées ci-dessous."
      )
    })

    it('donne les résultats de l’audit', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      const resultats = screen.getByRole('region', { name: 'Résultats des tests' })
      expect(within(resultats).getByText(/^L'audit de conformité/).textContent).toBe(
        "L'audit de conformité réalisé en décembre 2026 par Arya Access révèle que, sur l'échantillon du site " +
          'audité, 77,36 % des critères du RGAA version 4.1.2 sont respectés.'
      )
      expect(within(resultats).getByText(/^Le taux moyen/).textContent).toBe(
        'Le taux moyen de conformité est de 92,54 %.'
      )
      expect(elementsDeLaListe(within(resultats).getByRole('list'))).toStrictEqual([
        'Nombre de critères applicables : 53',
        'Nombre de critères conformes : 41',
        'Nombre de critères non conformes : 12',
      ])
    })

    it('liste les douze critères non conformes avec leur intitulé du RGAA, puis les contenus non soumis', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      const [nonConformites, contenusNonSoumis] = within(
        screen.getByRole('region', { name: 'Contenus non accessibles' })
      ).getAllByRole('list')
      expect(elementsDeLaListe(nonConformites)).toStrictEqual([
        '1.2 – Chaque image de décoration est-elle correctement ignorée par les technologies d’assistance ?',
        '1.3 – Pour chaque image porteuse d’information ayant une alternative textuelle, cette alternative ' +
          'est-elle pertinente (hors cas particuliers) ?',
        '7.1 – Chaque script est-il, si nécessaire, compatible avec les technologies d’assistance ?',
        '8.9 – Dans chaque page web, les balises ne doivent pas être utilisées uniquement à des fins de ' +
          'présentation. Cette règle est-elle respectée ?',
        '9.1 – Dans chaque page web, l’information est-elle structurée par l’utilisation appropriée de titres ?',
        '9.2 – Dans chaque page web, la structure du document est-elle cohérente (hors cas particuliers) ?',
        '9.3 – Dans chaque page web, chaque liste est-elle correctement structurée ?',
        '10.1 – Dans le site web, des feuilles de styles sont-elles utilisées pour contrôler la présentation de ' +
          'l’information ?',
        '10.4 – Dans chaque page web, le texte reste-t-il lisible lorsque la taille des caractères est augmentée ' +
          'jusqu’à 200 %, au moins (hors cas particuliers) ?',
        '10.7 – Dans chaque page web, pour chaque élément recevant le focus, la prise de focus est-elle visible ?',
        '10.12 – Dans chaque page web, les propriétés d’espacement du texte peuvent-elles être redéfinies par ' +
          'l’utilisateur sans perte de contenu ou de fonctionnalité (hors cas particuliers) ?',
        '12.6 – Les zones de regroupement de contenus présentes dans plusieurs pages web (zones d’en-tête, de ' +
          'navigation principale, de contenu principal, de pied de page et de moteur de recherche) peuvent-elles ' +
          'être atteintes ou évitées ?',
      ])
      expect(elementsDeLaListe(contenusNonSoumis)).toStrictEqual([
        'Les fichiers disponibles dans des formats bureautiques publiés avant le 23 septembre 2018.',
        'Les contenus de tiers qui ne sont ni financés ni développés par l’organisme concerné et qui ne sont pas ' +
          'sous son contrôle.',
      ])
    })

    it('décrit les technologies, l’environnement de test, les outils et l’échantillon audité', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      const etablissement = screen.getByRole('region', {
        name: 'Établissement de cette déclaration d’accessibilité',
      })
      expect(within(etablissement).getByText(/^Cette déclaration a été établie/).textContent).toBe(
        'Cette déclaration a été établie le 07/12/2026.'
      )
      const [technologies, environnement, outils] = within(etablissement).getAllByRole('list')
      expect(elementsDeLaListe(technologies)).toStrictEqual(['HTML5', 'CSS', 'JavaScript'])
      expect(elementsDeLaListe(environnement)).toStrictEqual([
        'NVDA 2026 et Firefox 156',
        'JAWS 2025 et Firefox 156',
        'VoiceOver et Safari',
      ])
      expect(elementsDeLaListe(outils)).toStrictEqual([
        'WCAG Contrast checker (extension)',
        'Web Developer (extension)',
        'Headings Map (extension)',
        'Outils de développement du navigateur',
      ])
      const tableau = within(etablissement).getByRole('table', { name: "Pages de l'échantillon" })
      const enTetes = within(tableau).getAllByRole('columnheader')
      expect(enTetes.map((enTete) => enTete.textContent)).toStrictEqual(['N°', 'Page', 'Adresse'])
      enTetes.forEach((enTete) => {
        expect(enTete).toHaveAttribute('scope', 'col')
      })
      const lignes = within(tableau)
        .getAllByRole('row')
        .slice(1)
        .map((ligne) =>
          within(ligne)
            .getAllByRole('cell')
            .map((cellule) => cellule.textContent)
        )
      expect(lignes).toStrictEqual([
        ['1', 'Accueil', 'https://inclusion-numerique.anct.gouv.fr/'],
        ['2', 'Lieux', 'https://inclusion-numerique.anct.gouv.fr/lieux'],
        ['3', 'Dispositifs', 'https://inclusion-numerique.anct.gouv.fr/dispositifs'],
        ['4', 'Outils numériques', 'https://inclusion-numerique.anct.gouv.fr/outils-numeriques'],
        ['5', 'Données territoriales', 'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales'],
        [
          '6',
          'Synthèse et indicateurs',
          'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales/synthese-et-indicateurs/departement/41',
        ],
        [
          '7',
          'Lieux d’inclusion',
          'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales/lieux-inclusion/departement/41',
        ],
        [
          '8',
          'Médiateurs numériques',
          'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales/mediateurs-numeriques/departement/41',
        ],
        [
          '9',
          'Gouvernances',
          'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales/gouvernances/departement/41',
        ],
        [
          '10',
          'Feuille de route',
          'https://inclusion-numerique.anct.gouv.fr/donnees-territoriales/feuille-de-route/departement/41',
        ],
        ['11', 'Mentions légales', 'https://inclusion-numerique.anct.gouv.fr/mentions-legales'],
        ['12', 'Accessibilité', 'https://inclusion-numerique.anct.gouv.fr/accessibilite'],
        ['13', 'Plan du site', 'https://inclusion-numerique.anct.gouv.fr/plan-du-site'],
      ])
    })

    it('quand le tableau de l’échantillon est plus large que son cadre, le cadre est atteignable au clavier', () => {
      // GIVEN
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(942)
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(288)

      // WHEN
      afficherLaDeclaration(true)

      // THEN
      expect(cadreDuTableau()).toHaveAttribute('tabindex', '0')
    })

    it('quand le tableau de l’échantillon tient dans son cadre, le cadre n’ajoute pas d’arrêt de tabulation', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      expect(cadreDuTableau()).not.toHaveAttribute('tabindex')
      expect(screen.queryByRole('region', { name: "Pages de l'échantillon" })).not.toBeInTheDocument()
    })

    it('donne en liste le contact de l’ANCT repris du site Conseiller numérique', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      const contact = screen.getByRole('region', { name: 'Retour d’information et contact' })
      expect(elementsDeLaListe(within(contact).getByRole('list'))).toStrictEqual([
        'E-mail : societe.numerique@anct.gouv.fr',
        'Adresse : Agence nationale de la cohésion des territoires, 20 avenue de Ségur, 75007 Paris',
      ])
      expect(within(contact).getByRole('link', { name: 'societe.numerique@anct.gouv.fr' })).toHaveAttribute(
        'href',
        'mailto:societe.numerique@anct.gouv.fr'
      )
    })

    it('ne mentionne pas le générateur de déclaration, la déclaration ayant été rédigée par l’auditrice', () => {
      // WHEN
      afficherLaDeclaration(true)

      // THEN
      expect(screen.queryByRole('link', { name: "Générateur de Déclaration d'Accessibilité" })).not.toBeInTheDocument()
    })
  })

  describe('de l’application connectée, pas encore auditée', () => {
    it('garde ses rubriques et son état non conforme, sans résultats de tests', () => {
      // WHEN
      afficherLaDeclaration(false)

      // THEN
      expect(intitulesDesTitres(2)).toStrictEqual([
        'État de conformité',
        'Contenus non accessibles',
        'Établissement de cette déclaration d’accessibilité',
        'Amélioration et contact',
        'Voie de recours',
      ])
      expect(intitulesDesTitres(3)).toStrictEqual(['Non conformité', 'Technologies utilisées'])
      expect(screen.getByRole('region', { name: 'État de conformité' }).textContent).toBe(
        'État de conformité' +
          "Mon Inclusion Numérique est non conforme avec le RGAA. Le site n'a encore pas été audité."
      )
      expect(screen.getByText(/^Établie le/).textContent).toBe('Établie le 24 juillet 2026.')
      expect(screen.getByRole('link', { name: "Générateur de Déclaration d'Accessibilité" })).toOpenInNewTab(
        "Générateur de Déclaration d'Accessibilité"
      )
    })

    it('garde ses limitations connues et son délai de réponse', () => {
      // WHEN
      afficherLaDeclaration(false)

      // THEN
      const contenus = screen.getByRole('region', { name: 'Contenus non accessibles' })
      const limitations = within(contenus)
        .getAllByRole('listitem')
        .map((element) => within(element).getByText((_, noeud) => noeud?.tagName === 'STRONG').textContent)
      expect(limitations).toStrictEqual([
        "« i » d'information",
        "Lien d'évitement",
        'Titre de la page « Mon équipe »',
        'Problème de navigation au clavier dans les statistiques',
        'Phrases coupées au zoom 200 %',
      ])
      const contact = screen.getByRole('region', { name: 'Amélioration et contact' })
      expect(within(contact).getByText(/^Nous essayons/).textContent).toBe(
        'Nous essayons de répondre dans les 2 jours ouvrés.'
      )
    })
  })

  it.each([
    { intention: 'du site vitrine', vitrine: true },
    { intention: 'de l’application connectée', vitrine: false },
  ])('la déclaration $intention renvoie au schéma pluriannuel, au plan et au bilan de l’ANCT', ({ vitrine }) => {
    // WHEN
    afficherLaDeclaration(vitrine)

    // THEN
    ;['Schéma pluriannuel', 'Plan 2025', 'Bilan 2024'].forEach((intitule) => {
      const lien = screen.getByRole('link', { name: intitule })
      expect(lien).toHaveAttribute('href', 'https://docs.numerique.gouv.fr/docs/b8f7f83e-56cd-489f-a474-55ec325a2ba6/')
      expect(lien).toOpenInNewTab(intitule)
    })
  })

  it.each([
    { intention: 'du site vitrine', titre: 'Voies de recours', vitrine: true },
    { intention: 'de l’application connectée', titre: 'Voie de recours', vitrine: false },
  ])('la déclaration $intention indique les voies de recours auprès du Défenseur des droits', ({ titre, vitrine }) => {
    // WHEN
    afficherLaDeclaration(vitrine)

    // THEN
    const recours = screen.getByRole('region', { name: titre })
    expect(within(recours).getByRole('link', { name: 'Défenseur des droits' })).toHaveAttribute(
      'href',
      'https://formulaire.defenseurdesdroits.fr/'
    )
    expect(
      within(recours).getByRole('link', { name: 'le délégué du Défenseur des droits dans votre région' })
    ).toHaveAttribute('href', 'https://www.defenseurdesdroits.fr/saisir/delegues')
    expect(elementsDeLaListe(within(recours).getByRole('list'))[2]).toBe(
      "Envoyer un courrier par la poste (gratuit, ne pas mettre de timbre) à l'adresse Défenseur des droits, " +
        'Libre réponse 71120, 75342 Paris CEDEX 07.'
    )
  })
})

function afficherLaDeclaration(vitrine: boolean): void {
  render(<Accessibilite declaration={declarationDuSite(vitrine)} />)
}

function cadreDuTableau(): HTMLElement | null {
  return screen.getByRole('table', { name: "Pages de l'échantillon" }).closest('.fr-table__container')
}

function intitulesDesTitres(niveau: number): ReadonlyArray<string> {
  return screen.getAllByRole('heading', { level: niveau }).map((titre) => titre.textContent)
}

function elementsDeLaListe(liste: HTMLElement): ReadonlyArray<string> {
  return within(liste)
    .getAllByRole('listitem')
    .map((element) => element.textContent)
}
