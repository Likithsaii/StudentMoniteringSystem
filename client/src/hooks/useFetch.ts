import axios from 'axios'
import { useCallback, useEffect, useState, type DependencyList } from 'react'
import api, { getErrorMessage } from '../api/axios'
import type { ApiSuccess, Pagination } from '../types'

interface FetchState<T> {
  data: T | null
  pagination: Pagination | null
  loading: boolean
  error: string | null
  /** The url this state belongs to. Lets `loading` be true in the very render where `url` changes. */
  forUrl: string | null
}

export interface FetchResult<T> {
  data: T | null
  pagination: Pagination | null
  loading: boolean
  error: string | null
  refetch: () => void
}

/**
 * GET `url` and unwrap the API envelope. Re-fetches when `url` or anything in `deps` changes.
 * Pass `null` as the url to skip the request (for example while a required id is missing).
 * In-flight requests are cancelled on change or unmount, so a slow old response can never
 * overwrite a newer one. While a new url loads, the previous `data` is kept (so a page does
 * not flash empty) and `loading` is true.
 */
export function useFetch<T>(url: string | null, deps: DependencyList = []): FetchResult<T> {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    pagination: null,
    loading: url !== null,
    error: null,
    forUrl: null,
  })
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    if (url === null) {
      setState({ data: null, pagination: null, loading: false, error: null, forUrl: null })
      return
    }

    const controller = new AbortController()
    setState((s) => ({ ...s, loading: true, error: null, forUrl: url }))

    api
      .get<ApiSuccess<T>>(url, { signal: controller.signal })
      .then((res) =>
        setState({
          data: res.data.data,
          pagination: res.data.pagination ?? null,
          loading: false,
          error: null,
          forUrl: url,
        })
      )
      .catch((err: unknown) => {
        if (axios.isCancel(err)) return
        setState({ data: null, pagination: null, loading: false, error: getErrorMessage(err), forUrl: url })
      })

    return () => controller.abort()
    // `deps` is spread on purpose: callers list the extra values that should trigger a refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, reloadCount, ...deps])

  const refetch = useCallback(() => setReloadCount((n) => n + 1), [])

  return {
    data: state.data,
    pagination: state.pagination,
    // The effect has not started the request yet when forUrl still points at the old url
    loading: url !== null && (state.loading || state.forUrl !== url),
    error: state.error,
    refetch,
  }
}
