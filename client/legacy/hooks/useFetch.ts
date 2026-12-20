import { useCallback, useEffect, useRef, useState } from 'react'

interface FetchState<T> {
  data: T | null
  isLoading: boolean
  error: string | null
}

/**
 * Generic data-fetching hook.
 * Re-runs whenever deps change (like React's useEffect deps array).
 */
export function useFetch<T>(
  fetcher: () => Promise<{ data: { data?: T } }>,
  deps: unknown[] = []
) {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    isLoading: true,
    error: null,
  })

  // Stable ref to avoid stale closure issues
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher

  const execute = useCallback(async () => {
    setState((s) => ({ ...s, isLoading: true, error: null }))
    try {
      const res = await fetcherRef.current()
      setState({ data: res.data.data ?? null, isLoading: false, error: null })
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred'
      setState({ data: null, isLoading: false, error: message })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => { execute() }, [execute])

  return { ...state, refetch: execute }
}
