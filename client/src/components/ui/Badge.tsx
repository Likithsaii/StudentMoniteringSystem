import type { ReactNode } from 'react'
import type { BadgeTone } from '../../utils/ui'

interface BadgeProps {
  tone?: BadgeTone
  children: ReactNode
}

const Badge = ({ tone = 'neutral', children }: BadgeProps) => (
  <span className={`badge badge--${tone}`}>{children}</span>
)

export default Badge
