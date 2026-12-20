/** "92.5%", or an em dash when there is no data yet. */
export const formatPercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? '—' : `${value}%`

/** "Mar 5" from an ISO date. Uses UTC because the server stores calendar days as UTC midnight. */
export const formatShortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "5 Mar 2024" from an ISO date. UTC, for the same reason as formatShortDate. */
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** "5 Mar 2024, 14:30" in the viewer's local time zone. */
export const formatDateTime = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
