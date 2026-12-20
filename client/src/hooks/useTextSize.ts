import { useCallback, useEffect, useState } from 'react'

export type TextSize = 'normal' | 'large' | 'xlarge'

const STORAGE_KEY = 'sms-text-size'
const ORDER: readonly TextSize[] = ['normal', 'large', 'xlarge']

const readSaved = (): TextSize => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'normal' || saved === 'large' || saved === 'xlarge') return saved
  } catch {
    // storage blocked: use the default
  }
  return 'normal'
}

/** Text size steps for the parent view. Only active when `enabled`; CSS reads data-text-size on <html>. */
export const useTextSize = (enabled: boolean) => {
  const [size, setSize] = useState<TextSize>(readSaved)

  useEffect(() => {
    if (!enabled) return
    const root = document.documentElement
    root.setAttribute('data-text-size', size)
    return () => root.removeAttribute('data-text-size')
  }, [enabled, size])

  const cycle = useCallback(() => {
    setSize((current) => {
      const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length]
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // ignore; the choice just won't persist
      }
      return next
    })
  }, [])

  return { size, cycle }
}
