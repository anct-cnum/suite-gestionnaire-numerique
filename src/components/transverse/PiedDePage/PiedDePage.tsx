import Link from 'next/link'
import { ReactElement } from 'react'

import ExternalLink from '@/components/shared/ExternalLink/ExternalLink'
import { declarationDuSite, mentionPiedDePage } from '@/shared/declarationAccessibilite'

export default function PiedDePage({ vitrine = false }: Props): ReactElement {
  const lienAccueil = vitrine
    ? { 'aria-label': "République Française - Retour à l'accueil Inclusion Numérique", href: '/' }
    : { href: '/tableau-de-bord', title: 'Accueil' }

  return (
    <footer className="fr-footer" id="footer" role="contentinfo">
      <div className="fr-container">
        <div className="fr-footer__body">
          <div className="fr-footer__brand fr-enlarge-link">
            <Link {...lienAccueil}>
              <p aria-hidden={vitrine ? true : undefined} className="fr-logo">
                République
                <br />
                Française
              </p>
            </Link>
          </div>
          <div className="fr-footer__content">
            <ul className="fr-footer__content-list">
              <li className="fr-footer__content-item">
                <ExternalLink
                  className="fr-footer__content-link"
                  href="https://legifrance.gouv.fr"
                  title="legifrance.gouv.fr"
                >
                  legifrance.gouv.fr
                </ExternalLink>
              </li>
              <li className="fr-footer__content-item">
                <ExternalLink
                  className="fr-footer__content-link"
                  href="https://gouvernement.fr"
                  title="gouvernement.fr"
                >
                  gouvernement.fr
                </ExternalLink>
              </li>
              <li className="fr-footer__content-item">
                <ExternalLink
                  className="fr-footer__content-link"
                  href="https://service-public.fr"
                  title="service-public.fr"
                >
                  service-public.fr
                </ExternalLink>
              </li>
              <li className="fr-footer__content-item">
                <ExternalLink className="fr-footer__content-link" href="https://data.gouv.fr" title="data.gouv.fr">
                  data.gouv.fr
                </ExternalLink>
              </li>
            </ul>
          </div>
        </div>
        <div className="fr-footer__bottom">
          <ul className="fr-footer__bottom-list">
            {vitrine ? (
              <li className="fr-footer__bottom-item">
                <Link className="fr-footer__bottom-link" href="/plan-du-site">
                  Plan du site
                </Link>
              </li>
            ) : null}
            <li className="fr-footer__bottom-item">
              <Link className="fr-footer__bottom-link" href="/accessibilite">
                {mentionPiedDePage(declarationDuSite(vitrine))}
              </Link>
            </li>
            <li className="fr-footer__bottom-item">
              <Link className="fr-footer__bottom-link" href="/mentions-legales">
                Mentions légales
              </Link>
            </li>
            <li className="fr-footer__bottom-item">
              <Link className="fr-footer__bottom-link" href="/conditions-generales-utilisation">
                Conditions générales d&apos;utilisation
              </Link>
            </li>
            <li className="fr-footer__bottom-item">
              <Link className="fr-footer__bottom-link" href="/politique-confidentialite">
                Politique de confidentialité
              </Link>
            </li>
            <li className="fr-footer__bottom-item">
              <ExternalLink
                className="fr-footer__bottom-link"
                href="https://github.com/anct-cnum/suite-gestionnaire-numerique"
                title="Code source"
              >
                Code source
              </ExternalLink>
            </li>
          </ul>
          <div className="fr-footer__bottom-copy">
            <p>
              Sauf mention explicite de propriété intellectuelle détenue par des tiers, les contenus de ce site sont
              proposés sous{' '}
              <ExternalLink
                href="https://github.com/etalab/licence-ouverte/blob/master/LO.md"
                title="licence etalab-2.0"
              >
                licence etalab-2.0
              </ExternalLink>
            </p>
          </div>
        </div>
      </div>
    </footer>
  )
}

type Props = Readonly<{
  vitrine?: boolean
}>
