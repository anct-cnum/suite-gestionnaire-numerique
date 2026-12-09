import classNames from 'classnames'

import styles from './TitleIcon.module.css'
import type { ReactElement } from 'react'

export default function TitleIcon({
  background = 'blue',
  balise: Balise = 'div',
  className,
  icon,
  size = 'medium',
}: Props): ReactElement {
  return (
    <Balise className={classNames(styles.container, styles[background], styles[size], 'fr-mr-2w', className)}>
      <span aria-hidden="true" className={classNames(styles.icon, `fr-icon-${icon}`)} />
    </Balise>
  )
}

type Props = Readonly<{
  background?: 'blue' | 'green' | 'pink' | 'purple' | 'red' | 'white'
  // « span » pour placer l'icône dans un paragraphe (RGAA 8.9, #2416) : même rendu, l'icône est en inline-flex
  balise?: 'div' | 'span'
  className?: string
  icon?: string
  size?: 'large' | 'medium-large' | 'medium' | 'small'
}>
