import { ReactElement } from 'react'

import AidantDetailsHeader from '@/components/AidantDetails/AidantDetailsHeader'
import InformationsPersonnellesCard from '@/components/AidantDetails/AidantDetailsInformationsPersonnelles'
import AidantDetailsLieuxActivite from '@/components/AidantDetails/AidantDetailsLieuxActivite'
import AidantDetailsStructureEmployeuse from '@/components/AidantDetails/AidantDetailsStructureEmployeuse'
import MenuCollant, { type SideMenuItem } from '@/components/AidantDetails/MenuCollant'
import styles from '@/components/AidantDetails/MenuCollant.module.css'
import TableauVide from '@/components/shared/TableauVide/TableauVide'

export type AidantDetailsHeaderData = Readonly<{
  modificationAutheur?: string
  modificationDate?: string
  nom: string
  prenom: string
  tags: ReadonlyArray<string>
}>

export type InformationsPersonnellesData = Readonly<{
  aidantId: number
  emails: ReadonlyArray<string>
  nom: string
  peutModifier: boolean
  prenom: string
  telephone?: string
}>

export type StructureEmployeuseData = Readonly<{
  adresse: string
  contacts: ReadonlyArray<
    Readonly<{
      email: string
      estReferentFNE: boolean
      fonction: string
      id: number
      nom: string
      prenom: string
      telephone: string
    }>
  >
  departement?: string
  nom: string
  region?: string
  siret?: string
  type: string
}>

export type LieuActiviteData = Readonly<{
  adresse: string
  idCoopCarto: null | string
  nom: string
}>

export type AidantDetailsData = Readonly<{
  header: AidantDetailsHeaderData
  informationsPersonnelles: InformationsPersonnellesData
  lieuxActivite: ReadonlyArray<LieuActiviteData>
  structuresEmployeuses: ReadonlyArray<StructureEmployeuseData>
}>

export default function AidantDetails(props: Props): ReactElement {
  const { data } = props

  // Cacher la section activités si rôle = médiateur ET pas de labelisation/habilitation
  const isMediateur = data.header.tags.includes('Médiateur')
  const hasLabelisation =
    data.header.tags.includes('Conseiller numérique') || data.header.tags.includes('Aidant numérique')
  const shouldShowActivites = !(isMediateur && !hasLabelisation)

  const menuItems: ReadonlyArray<SideMenuItem> = [
    { linkProps: { href: '#informations-personnelles' }, text: 'Informations personnelles' },
    { linkProps: { href: '#structures-employeuses' }, text: 'Structures employeuses' },
    ...(shouldShowActivites ? [{ linkProps: { href: '#activites' }, text: 'Activités' }] : []),
    { linkProps: { href: '#lieux-activite' }, text: "Lieux d'activité" },
  ]
  return (
    <div className={`fr-container fr-py-4w ${styles.fullWidth}`}>
      <div className={styles.layout}>
        <div className={styles.menuContainer}>
          <MenuCollant contentId="aidant-content" items={menuItems} />
        </div>
        <div className={styles.contentContainer} id="aidant-content">
          <div id="header">
            <AidantDetailsHeader data={data.header} />
          </div>

          <div id="informations-personnelles">
            <InformationsPersonnellesCard data={data.informationsPersonnelles} />
          </div>

          <div id="structures-employeuses">
            {data.structuresEmployeuses.length === 0 ? (
              <section
                aria-labelledby="structure-employeuse-titre"
                className="grey-border border-radius fr-mb-2w fr-p-4w"
              >
                <header className="separator fr-mb-6w">
                  <h2 className="fr-h6" id="structure-employeuse-titre">
                    Structure employeuse
                  </h2>
                </header>
                <TableauVide variante="bleuFrance">
                  <span className="fr-text--bold">👻 Aucune structure employeuse trouvée</span>
                  {` pour ${data.informationsPersonnelles.nom} ${data.informationsPersonnelles.prenom}`}
                </TableauVide>
              </section>
            ) : (
              data.structuresEmployeuses.map((structure) => (
                <AidantDetailsStructureEmployeuse data={structure} key={structure.nom} />
              ))
            )}
          </div>

          <div id="lieux-activite">
            <AidantDetailsLieuxActivite
              data={data.lieuxActivite}
              nom={data.informationsPersonnelles.nom}
              prenom={data.informationsPersonnelles.prenom}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

type Props = Readonly<{
  data: AidantDetailsData
}>
