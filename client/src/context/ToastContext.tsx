import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import Icon from '../components/ui/Icon'

export type ToastTone = 'success' | 'error' | 'info'

/** An optional button on a toast, used for Undo. The toast closes when it is pressed. */
export interface ToastAction {
  label: string
  onClick: () => void | Promise<void>
}

interface Toast {
  id: number
  tone: ToastTone
  message: string
  action?: ToastAction
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone, action?: ToastAction) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const AUTO_DISMISS_MS: Record<ToastTone, number> = { success: 5000, info: 6000, error: 9000 }
/** A toast with an action stays longer, so there is time to use it. */
const ACTION_DISMISS_MS = 10000

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((t) => t.id !== id))
  }, [])

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success', action?: ToastAction) => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-3), { id, tone, message, action }])
      window.setTimeout(() => dismiss(id), action ? ACTION_DISMISS_MS : AUTO_DISMISS_MS[tone])
    },
    [dismiss]
  )

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* The region stays mounted so screen readers announce new toasts. Errors use role="alert". */}
      <div className="toast-region" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast--${t.tone}`} role={t.tone === 'error' ? 'alert' : 'status'}>
            <Icon name={t.tone === 'error' ? 'alerts' : 'check'} />
            <span className="toast__message">{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  dismiss(t.id)
                  void t.action?.onClick()
                }}
              >
                {t.action.label}
              </button>
            )}
            <button type="button" className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss message">
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useToast = (): ToastContextValue => {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
