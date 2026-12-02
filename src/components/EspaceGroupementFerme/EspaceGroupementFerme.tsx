import { ReactElement } from 'react'

export default function EspaceGroupementFerme(): ReactElement {
  return (
    <div className="fr-container fr-my-8w">
      <h1 className="fr-h2">Votre espace groupement arrive bientôt</h1>
      <p>
        Nous préparons l’espace des gestionnaires de hub et de grand réseau sur Mon Inclusion Numérique. Il n’est pas
        encore ouvert.
      </p>
      <a className="fr-btn fr-btn--secondary" href="/api/auth/signout?callbackUrl=/connexion">
        Se déconnecter
      </a>
    </div>
  )
}
