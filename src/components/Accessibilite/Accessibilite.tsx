import { ReactElement, ReactNode } from 'react'

import TableauEchantillon from './TableauEchantillon'
import ExternalLink from '../shared/ExternalLink/ExternalLink'
import PageTitle from '../shared/PageTitle/PageTitle'
import { DeclarationAccessibilite, libelleEtat } from '@/shared/declarationAccessibilite'

export default function Accessibilite({ declaration }: Props): ReactElement {
  const { audit, contact, intitules, site } = declaration
  const etat = libelleEtat[declaration.etat]

  return (
    <div className="fr-container fr-mb-7w">
      <div className="fr-grid-row fr-grid-row--center">
        <article aria-labelledby="declaration-accessibilite-title" className="fr-col-12 fr-col-md-10 fr-col-lg-8">
          <PageTitle id="declaration-accessibilite-title">Déclaration d&apos;accessibilité</PageTitle>

          <p>Établie le {declaration.dateEtablissement}.</p>

          <p>
            L&apos;Agence nationale de la cohésion des territoires s&apos;engage à rendre son service accessible,
            conformément à l&apos;article 47 de la loi n° 2005-102 du 11 février 2005.
          </p>

          <p className="fr-mb-1w">À cette fin, nous mettons en œuvre la stratégie et les actions suivantes&nbsp;:</p>
          <ul className="fr-list fr-pl-2w fr-mb-3w">
            {declaration.strategie.map((document) => (
              <li key={document.libelle}>
                <ExternalLink href={document.href} title={document.libelle}>
                  {document.libelle}
                </ExternalLink>
              </li>
            ))}
          </ul>

          <p>
            Cette déclaration d&apos;accessibilité s&apos;applique à <strong>{site.nom}</strong> (
            <ExternalLink href={site.url} title={site.url}>
              {site.url}
            </ExternalLink>
            ).
          </p>

          <section aria-labelledby="etat-conformite-title" className="fr-mb-5w">
            <div className="fr-callout fr-callout--brown-caramel">
              <h2 className="fr-callout__title" id="etat-conformite-title">
                État de conformité
              </h2>
              <p className="fr-callout__text">
                {audit === undefined ? (
                  <>
                    <strong>{site.nom}</strong> est <strong>{etat}</strong> avec le{' '}
                    <abbr title="Référentiel général d'amélioration de l'accessibilité">RGAA</abbr>. Le site n&apos;a
                    encore pas été audité.
                  </>
                ) : (
                  <>
                    <strong>{site.nom}</strong> est <strong>{etat}</strong> avec le référentiel général
                    d&apos;amélioration de l&apos;accessibilité (RGAA) version {audit.versionReferentiel} en raison des
                    non-conformités énumérées ci-dessous.
                  </>
                )}
              </p>
            </div>
          </section>

          {audit === undefined ? null : (
            <Rubrique id="resultats-tests-title" titre="Résultats des tests">
              <p>
                L&apos;audit de conformité réalisé en {audit.periode} par {audit.prestataire} révèle que, sur
                l&apos;échantillon du site audité, {audit.tauxConformite} des critères du RGAA version{' '}
                {audit.versionReferentiel} sont respectés.
              </p>
              <p>Le taux moyen de conformité est de {audit.tauxMoyen}.</p>
              <p className="fr-mb-1w">Détail&nbsp;:</p>
              <ul className="fr-list fr-pl-2w">
                <li>Nombre de critères applicables&nbsp;: {audit.criteresApplicables}</li>
                <li>Nombre de critères conformes&nbsp;: {audit.criteresConformes}</li>
                <li>Nombre de critères non conformes&nbsp;: {audit.criteresNonConformes.length}</li>
              </ul>
            </Rubrique>
          )}

          <Rubrique id="contenus-non-accessibles-title" titre="Contenus non accessibles">
            {audit === undefined ? null : (
              <>
                <h3 className="fr-h6 fr-mb-1w">Non-conformités</h3>
                <p className="fr-mb-1w">Liste des critères non conformes&nbsp;:</p>
                <ul className="fr-list fr-pl-2w fr-mb-3w">
                  {audit.criteresNonConformes.map((critere) => (
                    <li key={critere.numero}>
                      {critere.numero} – {critere.intitule}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {declaration.limitationsConnues.length === 0 ? null : (
              <>
                <p>Les contenus listés ci-dessous ne sont pas accessibles pour les raisons suivantes.</p>
                <h3 className="fr-h6 fr-mb-1w">Non conformité</h3>
                <p className="fr-mb-1w">
                  Malgré nos efforts, certains contenus sont inaccessibles. Vous trouverez ci-dessous une liste des
                  limitations connues et des solutions potentielles&nbsp;:
                </p>
                <ol className="fr-list fr-mb-3w">
                  {declaration.limitationsConnues.map((limitation) => (
                    <li key={limitation.titre}>
                      <strong>{limitation.titre}</strong>&nbsp;: {limitation.detail}
                    </li>
                  ))}
                </ol>
              </>
            )}
            {declaration.contenusNonSoumis.length === 0 ? null : (
              <>
                <h3 className="fr-h6 fr-mb-1w">Contenus non soumis à l&apos;obligation d&apos;accessibilité</h3>
                <ul className="fr-list fr-pl-2w">
                  {declaration.contenusNonSoumis.map((contenu) => (
                    <li key={contenu}>{contenu}</li>
                  ))}
                </ul>
              </>
            )}
          </Rubrique>

          <Rubrique id="etablissement-declaration-title" titre="Établissement de cette déclaration d’accessibilité">
            <p>Cette déclaration a été établie le {declaration.dateEtablissement}.</p>
            <h3 className="fr-h6 fr-mb-1w">{intitules.technologies}</h3>
            <p className="fr-mb-1w">
              L&apos;accessibilité de {site.nom} s&apos;appuie sur les technologies suivantes&nbsp;:
            </p>
            <ul className="fr-list fr-pl-2w fr-mb-3w">
              {declaration.technologies.map((technologie) => (
                <li key={technologie}>{technologie}</li>
              ))}
            </ul>
            <Liste elements={declaration.environnementTest} titre="Environnement de test" />
            <Liste elements={declaration.outils} titre="Outils pour évaluer l’accessibilité" />
            {declaration.echantillon.length === 0 ? null : (
              <>
                <h3 className="fr-h6 fr-mb-1w">Pages du site ayant fait l’objet de la vérification de conformité</h3>
                <TableauEchantillon declaration={declaration} />
              </>
            )}
          </Rubrique>

          <Rubrique id="contact-title" titre={intitules.contact}>
            <p>
              Si vous n&apos;arrivez pas à accéder à un contenu ou à un service, vous pouvez contacter{' '}
              {contact.responsable} pour être orienté vers une alternative accessible ou obtenir le contenu sous une
              autre forme.
            </p>
            <ul className="fr-list fr-pl-2w">
              <li>
                E-mail&nbsp;:{' '}
                <a className="fr-link" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              </li>
              <li>Adresse&nbsp;: {contact.adresse}</li>
            </ul>
            {contact.delaiReponse === undefined ? null : (
              <p>Nous essayons de répondre dans les {contact.delaiReponse}.</p>
            )}
          </Rubrique>

          <Rubrique id="voie-recours-title" titre={intitules.recours}>
            <p>
              Cette procédure est à utiliser dans le cas suivant&nbsp;: vous avez signalé au responsable du site
              internet un défaut d&apos;accessibilité qui vous empêche d&apos;accéder à un contenu ou à un des services
              du portail et vous n&apos;avez pas obtenu de réponse satisfaisante.
            </p>
            <p className="fr-mb-1w">Vous pouvez&nbsp;:</p>
            <ul className="fr-list fr-pl-2w">
              <li>
                Écrire un message au{' '}
                <ExternalLink href="https://formulaire.defenseurdesdroits.fr/" title="Défenseur des droits">
                  Défenseur des droits
                </ExternalLink>
                &nbsp;;
              </li>
              <li>
                Contacter{' '}
                <ExternalLink
                  href="https://www.defenseurdesdroits.fr/saisir/delegues"
                  title="le délégué du Défenseur des droits dans votre région"
                >
                  le délégué du Défenseur des droits dans votre région
                </ExternalLink>
                &nbsp;;
              </li>
              <li>
                Envoyer un courrier par la poste (gratuit, ne pas mettre de timbre) à l&apos;adresse Défenseur des
                droits, Libre réponse 71120, 75342 Paris CEDEX 07.
              </li>
            </ul>
          </Rubrique>

          {declaration.generateur ? (
            <>
              <hr className="fr-hr" />
              <p className="fr-text--sm">
                Cette déclaration d&apos;accessibilité a été créée le {declaration.dateEtablissement} grâce au{' '}
                <ExternalLink
                  href="https://betagouv.github.io/a11y-generateur-declaration/#create"
                  title="Générateur de Déclaration d'Accessibilité"
                >
                  Générateur de Déclaration d&apos;Accessibilité
                </ExternalLink>
                .
              </p>
            </>
          ) : null}
        </article>
      </div>
    </div>
  )
}

function Rubrique({ children, id, titre }: RubriqueProps): ReactElement {
  return (
    <section aria-labelledby={id} className="fr-mb-5w">
      <h2 className="fr-h4 fr-mb-2w" id={id}>
        {titre}
      </h2>
      {children}
    </section>
  )
}

function Liste({ elements, titre }: ListeProps): null | ReactElement {
  if (elements.length === 0) {
    return null
  }

  return (
    <>
      <h3 className="fr-h6 fr-mb-1w">{titre}</h3>
      <ul className="fr-list fr-pl-2w fr-mb-3w">
        {elements.map((element) => (
          <li key={element}>{element}</li>
        ))}
      </ul>
    </>
  )
}

type Props = Readonly<{
  declaration: DeclarationAccessibilite
}>

type RubriqueProps = Readonly<{
  children: ReactNode
  id: string
  titre: string
}>

type ListeProps = Readonly<{
  elements: ReadonlyArray<string>
  titre: string
}>
