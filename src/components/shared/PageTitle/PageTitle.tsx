import { PropsWithChildren, ReactElement, Ref } from 'react'

export default function PageTitle({ children, id, margin = 'fr-mt-5w', ref }: Props): ReactElement {
  return (
    <h1
      className={`color-blue-france ${margin}`}
      id={id}
      ref={ref}
      style={{ fontSize: '2.25rem', lineHeight: '2.5rem' }}
      // Titre qui reçoit le focus par programme (ex. après la suppression de la dernière ligne d'une liste)
      tabIndex={ref === undefined ? undefined : -1}
    >
      {children}
    </h1>
  )
}

type Props = PropsWithChildren<
  Readonly<{
    id?: string
    margin?: string
    ref?: Ref<HTMLHeadingElement>
  }>
>
