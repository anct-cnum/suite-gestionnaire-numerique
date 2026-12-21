'use client'

import Image from 'next/image'
import Link from 'next/link'
import { signOut } from 'next-auth/react'
import { ReactElement, useContext, useTransition } from 'react'

import styles from './MenuUtilisateur.module.css'
import { clientContext } from '@/components/shared/ClientContext'
import SpinnerSimple from '@/components/shared/Spinner/SpinnerSimple'
import SelecteurDepartement from '@/components/transverse/EnTete/MenuUtilisateur/SelecteurDepartement/SelecteurDepartement'
import SelecteurGroupement from '@/components/transverse/EnTete/MenuUtilisateur/SelecteurGroupement/SelecteurGroupement'
import SelecteurRegion from '@/components/transverse/EnTete/MenuUtilisateur/SelecteurRegion/SelecteurRegion'
import SelecteurRole from '@/components/transverse/EnTete/MenuUtilisateur/SelecteurRole/SelecteurRole'
import SelecteurStructure from '@/components/transverse/EnTete/MenuUtilisateur/SelecteurStructure/SelecteurStructure'

export default function MenuUtilisateur({ ariaControlsId }: Props): ReactElement {
  const { sessionUtilisateurViewModel } = useContext(clientContext)
  const [isChangingRole, startRoleTransition] = useTransition()

  return (
    <>
      <div className="fr-mb-8v separator">
        <Image
          alt=""
          className="grey-border border-radius"
          height={80}
          src={`${process.env.NEXT_PUBLIC_HOST}/${sessionUtilisateurViewModel.role.pictogramme}.svg`}
          width={80}
        />
        <div className="fr-mb-0 fr-h4">
          <span className={`color-blue-france ${styles.nom}`}>{sessionUtilisateurViewModel.prenom}</span>
          <span className={`color-blue-france ${styles.nom}`}>{sessionUtilisateurViewModel.nom}</span>
        </div>
        <div className="fr-text--xs color-blue-france">{sessionUtilisateurViewModel.email}</div>
      </div>
      <ul aria-label="liens-menu" className={`fr-mb-6v fr-pb-6v fr-links-group ${styles['fr-links-group']} separator`}>
        <li>
          <Link
            aria-controls={ariaControlsId}
            className="fr-text--md fr-link fr-icon-account-circle-line fr-link--icon-left"
            href="/mes-informations-personnelles"
          >
            Mes informations
          </Link>
        </li>
        <li>
          <Link
            aria-controls={ariaControlsId}
            className="fr-text-md fr-link fr-icon-settings-5-line fr-link--icon-left"
            href="/mes-parametres"
          >
            Mes paramètres
          </Link>
        </li>
        <li>
          <Link
            aria-controls={ariaControlsId}
            className="fr-text-md fr-link fr-icon-team-line fr-link--icon-left"
            href="/mes-utilisateurs"
          >
            Mon équipe
          </Link>
        </li>
      </ul>
      {sessionUtilisateurViewModel.peutChangerDeRole ? (
        <SelecteurRole ariaControlsId={ariaControlsId} startRoleTransition={startRoleTransition} />
      ) : null}
      <div className={`fr-mb-6v ${styles['zone-selecteurs']}`}>
        {isChangingRole ? (
          <SpinnerSimple size="small" text="Changement de rôle..." />
        ) : (
          <>
            {sessionUtilisateurViewModel.role.type === 'gestionnaire_departement' &&
            sessionUtilisateurViewModel.peutChangerDeRole ? (
              <SelecteurDepartement ariaControlsId={ariaControlsId} />
            ) : null}
            {sessionUtilisateurViewModel.role.type === 'gestionnaire_groupement' &&
            sessionUtilisateurViewModel.peutChangerDeRole ? (
              <SelecteurGroupement ariaControlsId={ariaControlsId} />
            ) : null}
            {sessionUtilisateurViewModel.role.type === 'gestionnaire_region' &&
            sessionUtilisateurViewModel.peutChangerDeRole ? (
              <SelecteurRegion ariaControlsId={ariaControlsId} />
            ) : null}
            {sessionUtilisateurViewModel.role.type === 'gestionnaire_structure' &&
            sessionUtilisateurViewModel.peutChangerDeRole ? (
              <SelecteurStructure ariaControlsId={ariaControlsId} />
            ) : null}
          </>
        )}
      </div>
      <div className="fr-btns-group--center">
        <button
          className={`fr-btn fr-btn--secondary fr-btn--icon-left fr-icon-logout-box-r-line ${styles.deconnexion} fr-col-12`}
          name="deconnexion"
          onClick={() => {
            void signOut({ callbackUrl: '/connexion' })
          }}
          type="button"
        >
          Se déconnecter
        </button>
      </div>
    </>
  )
}

type Props = Readonly<{
  ariaControlsId: string
}>
