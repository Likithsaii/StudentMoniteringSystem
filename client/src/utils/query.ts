type QueryValue = string | number | boolean | null | undefined

/** "?a=1&b=x" from an object. Empty, null and undefined values are left out; returns "" when nothing is left. */
export const buildQuery = (params: Record<string, QueryValue>): string => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
