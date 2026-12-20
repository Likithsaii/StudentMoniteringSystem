import type { Ref } from '../types'

/**
 * Reference fields come back as a bare id, or as the whole document when the server populated them.
 * These helpers let components read either shape without casting.
 */
export const refObject = <T extends object>(ref: Ref<T> | null | undefined): T | null =>
  ref !== null && ref !== undefined && typeof ref !== 'string' ? ref : null

export const refId = <T extends { _id: string }>(ref: Ref<T> | null | undefined): string =>
  typeof ref === 'string' ? ref : (ref?._id ?? '')
