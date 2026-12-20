import type { CSSProperties } from 'react'

/**
 * Grey placeholder shapes shown while data loads, laid out like the real content so the
 * page does not jump when it arrives. They are hidden from screen readers; the wrapper
 * announces "Loading" once instead.
 */

interface SkeletonProps {
  width?: string
  height?: string
  radius?: string
  className?: string
}

export const Skeleton = ({ width = '100%', height = '1rem', radius, className = '' }: SkeletonProps) => {
  const style: CSSProperties = { width, height, ...(radius && { borderRadius: radius }) }
  return <span className={`skeleton ${className}`} style={style} aria-hidden="true" />
}

/** Live region wrapper: one "Loading …" announcement for a whole group of placeholders. */
export const SkeletonGroup = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div role="status" aria-live="polite" aria-busy="true" className="skeleton-group">
    <span className="visually-hidden">{label}</span>
    {children}
  </div>
)

/** Rows of a table, used inside <tbody> by the Table component. */
export const SkeletonRows = ({ rows = 5, columns }: { rows?: number; columns: number }) => (
  <>
    {Array.from({ length: rows }, (_, r) => (
      <tr key={r} className="skeleton-row" aria-hidden="true">
        {Array.from({ length: columns }, (_, c) => (
          // Vary widths a little so it reads as text, not as a grid of bars
          <td key={c}>
            <Skeleton width={`${55 + ((r * 7 + c * 13) % 40)}%`} />
          </td>
        ))}
      </tr>
    ))}
  </>
)

/** A full table placeholder for places that are not using the Table component yet. */
export const SkeletonTable = ({ rows = 5, columns = 4, label = 'Loading' }: { rows?: number; columns?: number; label?: string }) => (
  <SkeletonGroup label={label}>
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {Array.from({ length: columns }, (_, c) => (
              <th key={c} aria-hidden="true">
                <Skeleton width="60%" height="0.75rem" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <SkeletonRows rows={rows} columns={columns} />
        </tbody>
      </table>
    </div>
  </SkeletonGroup>
)

export const SkeletonStatCards = ({ count = 4 }: { count?: number }) => (
  <div className="stat-grid" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <div key={i} className="stat-card stat-card--skeleton">
        <Skeleton width="55%" height="0.75rem" />
        <Skeleton width="40%" height="2rem" className="skeleton--mt" />
      </div>
    ))}
  </div>
)

export const SkeletonChart = () => (
  <div className="chart-card" aria-hidden="true">
    <Skeleton width="35%" height="1rem" />
    <Skeleton height="240px" className="skeleton--mt" radius="var(--radius-md)" />
  </div>
)

export const SkeletonList = ({ items = 4 }: { items?: number }) => (
  <ul className="alert-list" aria-hidden="true">
    {Array.from({ length: items }, (_, i) => (
      <li key={i} className="alert-item">
        <Skeleton width="30%" height="0.875rem" />
        <Skeleton width={`${70 + (i % 3) * 10}%`} className="skeleton--mt" />
      </li>
    ))}
  </ul>
)

export const SkeletonProfile = () => (
  <div className="profile-card" aria-hidden="true">
    <Skeleton width="4rem" height="4rem" radius="50%" />
    <div className="profile-card__main">
      <Skeleton width="40%" height="1.25rem" />
      <div className="profile-card__details">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <Skeleton width="50%" height="0.75rem" />
            <Skeleton width="80%" className="skeleton--mt-sm" />
          </div>
        ))}
      </div>
    </div>
  </div>
)
