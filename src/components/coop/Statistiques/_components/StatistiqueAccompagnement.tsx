import { numberToPercentage, numberToString } from '../utils'
import { typeActivitePictograms, typeActivitePluralLabels, TypeActivite } from '../mappings'
import classNames from 'classnames'
import { ReactNode } from 'react'

export const StatistiqueAccompagnement = ({
  typeActivite,
  count,
  proportion,
  className,
  children,
}: {
  typeActivite: string
  count: number
  proportion: number
  className?: string
  children?: ReactNode
}) => {
  const isKnownType = typeActivite in typeActivitePictograms
  const Pictogram = isKnownType ? typeActivitePictograms[typeActivite as TypeActivite] : null

  return (
    <div className={classNames(className, 'fr-flex fr-align-items-center fr-flex-gap-4v')}>
      {Pictogram && (
        <div
          className="fr-border-radius--8 fr-background-default--grey"
          aria-hidden
          style={{ height: '56px', width: '56px' }}
        >
          <Pictogram width={56} height={56} />
        </div>
      )}
      <div>
        {/* MIN (#2246) : le nombre et la part passent à la ligne au lieu de déborder */}
        {/* MIN (#2416, RGAA 8.9) : chiffres et libellé en paragraphes ; rendu inchangé */}
        <p className="fr-flex fr-direction-row fr-align-items-baseline fr-flex-wrap fr-mb-0">
          <span className="fr-h4 fr-mb-0">{numberToString(count ?? 0)}</span>
          <span className="fr-ml-2v fr-text--sm fr-mb-0 fr-text-mention--grey ">{numberToPercentage(proportion)}</span>
          {children}
        </p>
        <p className="fr-text--sm fr-mb-0">
          {isKnownType ? typeActivitePluralLabels[typeActivite as TypeActivite] : typeActivite}
        </p>
      </div>
    </div>
  )
}
