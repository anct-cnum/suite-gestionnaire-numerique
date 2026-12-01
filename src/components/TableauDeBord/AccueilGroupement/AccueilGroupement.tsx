import { ReactElement } from 'react'

export default function AccueilGroupement({ groupement, prenom, type }: Props): ReactElement {
  return (
    <>
      <h1 className="color-blue-france fr-display--xs fr-text--regular fr-mt-5w fr-mb-2w">
        <span aria-hidden="true">👋 </span>
        Bonjour {prenom}
      </h1>
      <p className="color-blue-france fr-text--xl fr-text--regular">
        {groupement === null
          ? 'Aucun groupement n’est rattaché à votre compte.'
          : `Bienvenue sur l’espace de pilotage de votre ${type} - ${groupement}`}
      </p>
      <hr className="fr-hr" />
      <p>Les chiffres de votre tableau de bord arrivent bientôt. D’ici là, vos données sont accessibles par le menu.</p>
    </>
  )
}

type Props = Readonly<{
  groupement: null | string
  prenom: string
  type: 'hub' | 'réseau'
}>
