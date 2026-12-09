import { ReactElement } from 'react'

export default function CarteStatistiqueConseillersNumeriques({ nombre, sousTexte }: Props): ReactElement {
  return (
    <div className="background-blue-france fr-p-3w fr-mb-1w" style={{ flex: 1 }}>
      {/* RGAA 8.9 (#2416) : le chiffre et les libellés sont des paragraphes ; rendu inchangé */}
      <p className="fr-h2 fr-m-0">{nombre}</p>
      <p className="font-weight-500 fr-mb-0">Labellisés Conseiller Numérique</p>
      <p className="fr-text--xs color-blue-france fr-mb-0">{sousTexte}</p>
    </div>
  )
}

type Props = Readonly<{
  nombre: string
  sousTexte: string
}>
