import type { ReactNode } from 'react'
import EmptyState from '../ui/EmptyState'

interface ChartCardProps {
  title: string
  /** When true, the message replaces the chart. */
  empty?: boolean
  emptyMessage?: string
  /** What to do next, shown under the message. */
  emptyHint?: string
  /** Not needed when `empty` is true. */
  children?: ReactNode
}

/** Titled panel with a fixed-height body, which Recharts' ResponsiveContainer needs to size itself. */
const ChartCard = ({ title, empty = false, emptyMessage = 'No data yet', emptyHint, children }: ChartCardProps) => (
  <section className="chart-card">
    <h2 className="chart-card__title">{title}</h2>
    {empty ? <EmptyState message={emptyMessage} hint={emptyHint} /> : <div className="chart-card__body">{children}</div>}
  </section>
)

export default ChartCard
