import type { KeyboardEvent, ReactNode } from 'react'
import type { Pagination } from '../../types'
import EmptyState from './EmptyState'
import { SkeletonRows } from './Skeleton'

export interface Column<T> {
  /** Property read from the row when `render` is not given. */
  key: string
  header: string
  render?: (row: T) => ReactNode
  align?: 'left' | 'center' | 'right'
  /** Nice-to-have column: hidden on narrow screens so the important ones fit (not for parents, who get cards). */
  secondary?: boolean
}

export interface TableProps<T> {
  columns: readonly Column<T>[]
  rows: readonly T[]
  getRowKey: (row: T) => string
  caption?: string
  loading?: boolean
  emptyMessage?: string
  /** Pagination block from the API. The footer is hidden when absent or there is one page. */
  pagination?: Pagination | null
  onPageChange?: (page: number) => void
  onRowClick?: (row: T) => void
  /** Placeholder rows while loading; match the page size so the table does not jump. */
  skeletonRows?: number
}

const defaultCell = (row: object, key: string): ReactNode => {
  const value = (row as Record<string, unknown>)[key]
  return value === undefined || value === null || value === '' ? '—' : String(value)
}

function Table<T extends object>({
  columns,
  rows,
  getRowKey,
  caption,
  loading = false,
  emptyMessage = 'No records found',
  pagination,
  onPageChange,
  onRowClick,
  skeletonRows = 5,
}: TableProps<T>) {
  const onRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onRowClick?.(row)
    }
  }

  return (
    <div className="table-wrap">
      {loading && (
        <span role="status" className="visually-hidden">
          Loading {caption ?? 'data'}
        </span>
      )}
      <table className="table" aria-busy={loading || undefined}>
        {caption && <caption className="visually-hidden">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col" className={col.secondary ? 'col--secondary' : undefined} style={{ textAlign: col.align ?? 'left' }}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <SkeletonRows rows={skeletonRows} columns={columns.length} />
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="table__empty">
                <EmptyState message={emptyMessage} />
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className={onRowClick ? 'table__row--clickable' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                onKeyDown={onRowClick ? (e) => onRowKeyDown(e, row) : undefined}
              >
                {columns.map((col) => (
                  <td key={col.key} data-label={col.header} className={col.secondary ? 'col--secondary' : undefined} style={{ textAlign: col.align ?? 'left' }}>
                    {col.render ? col.render(row) : defaultCell(row, col.key)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>

      {pagination && pagination.pages > 1 && (
        <nav className="table__pagination" aria-label="Pagination">
          <span className="table__pagination-info">
            Page {pagination.page} of {pagination.pages} · {pagination.total} total
          </span>
          <button
            type="button"
            className="btn-secondary"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange?.(pagination.page - 1)}
          >
            Previous
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={pagination.page >= pagination.pages}
            onClick={() => onPageChange?.(pagination.page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  )
}

export default Table
