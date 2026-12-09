'use client'

import { numberToPercentage, numberToString } from '../utils'
import styles from './Graphique.module.css'
import { Cell, Pie, PieChart, Tooltip, TooltipProps } from 'recharts'

type PieData = { label: string; count: number; proportion: number }

const CustomTooltip = ({
  active,
  payload,
}: TooltipProps<number, string> & {
  payload?: { payload: PieData }[]
}) =>
  active &&
  payload &&
  payload.length > 0 && (
    <div
      className="fr-p-2v fr-border-radius--8 fr-tile--shadow fr-whitespace-nowrap fr-text--sm"
      style={{ backgroundColor: 'rgba(30, 27, 57, 0.95)', color: 'white' }}
    >
      <div className="fr-text--bold">{payload[0].payload.label}</div>
      <div>
        <span className="fr-text--xs">Accompagnements&nbsp;:</span>{' '}
        <span className="fr-text--bold">{numberToString(payload[0].payload.count)}</span>
        &emsp;
        {numberToPercentage(payload[0].payload.proportion)}
      </div>
    </div>
  )

export const AccompagnementPieChart = ({
  data,
  size,
  isAnimationActive = true,
  width = 24,
  colors = [],
  className,
  half = false,
}: {
  data: { label: string; count: number; proportion: number }[]
  size: number
  isAnimationActive?: boolean
  width?: number
  colors?: string[]
  className?: string
  half?: boolean
}) => {
  const isEmpty = data.length === 0 || data.every((item) => item.count === 0)
  const emptyData = [{ label: 'Aucune donnée', count: 1, proportion: 100 }]

  return (
    // #2251 : anneau redondant avec sa légende textuelle (libellé, nombre, part) : masqué aux aides techniques
    // et hors tabulation. fr-min-width-0 : le conteneur se rétrécit dans une ligne flexible comme l'anneau seul
    // le faisait, la légende voisine ne se décale pas (export imprimable inchangé)
    <div aria-hidden className="fr-min-width-0" style={{ width: size }}>
      {/* #2418 (RGAA 10.1) : la taille passe par le style de ce bloc et le graphique la suit (responsive), au lieu de
          ResponsiveContainer qui posait des attributs width et height sur une <div> */}
      <div className={className} style={{ height: half ? size / 2 + 10 : size, width: size }}>
        <PieChart accessibilityLayer={false} className={styles.graphique} responsive>
          <Pie
            rootTabIndex={-1}
            strokeWidth={0}
            dataKey="count"
            nameKey="label"
            isAnimationActive={isAnimationActive}
            data={isEmpty ? emptyData : data}
            cx="50%"
            cy={half ? '100%' : '50%'}
            innerRadius={size / 2 - width}
            outerRadius={size / 2}
            startAngle={half ? 180 : 0}
            endAngle={half ? 0 : 360}
          >
            {isEmpty ? (
              <Cell fill="var(--blue-france-975-75)" />
            ) : (
              data.map((item, index) => <Cell key={item.label} fill={colors[index % colors.length]} />)
            )}
          </Pie>
          {!isEmpty && <Tooltip content={<CustomTooltip />} />}
        </PieChart>
      </div>
    </div>
  )
}
