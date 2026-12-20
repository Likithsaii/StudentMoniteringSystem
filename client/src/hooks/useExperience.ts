import { useEffect } from 'react'
import type { Role } from '../types'
import { experienceFor } from '../utils/ui'

/**
 * Marks <html> with the look for this role (staff, student or parent).
 * It goes on <html>, not the shell, so modals rendered in a portal get the same tokens.
 */
export const useExperience = (role: Role | undefined) => {
  useEffect(() => {
    if (!role) return
    const root = document.documentElement
    root.setAttribute('data-experience', experienceFor(role))
    return () => root.removeAttribute('data-experience')
  }, [role])
}
