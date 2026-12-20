import { useState, type ReactNode } from 'react'
import { getErrorMessage } from '../../api/axios'
import Modal from './Modal'

interface ConfirmModalProps {
  title: string
  children: ReactNode
  confirmLabel: string
  busyLabel: string
  /** Use the red button for destructive actions. */
  danger?: boolean
  /** Runs the action. Throwing shows the error in the dialog and keeps it open. */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/** Yes/no dialog for actions that need a second click, with the server's error shown inline. */
const ConfirmModal = ({ title, children, confirmLabel, busyLabel, danger = false, onConfirm, onClose }: ConfirmModalProps) => {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setError(null)
    setBusy(true)
    try {
      await onConfirm()
    } catch (err) {
      setError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={danger ? 'btn-danger' : 'btn-primary'} onClick={confirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </>
      }
    >
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}
      {children}
    </Modal>
  )
}

export default ConfirmModal
