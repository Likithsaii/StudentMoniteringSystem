import { useState } from 'react'
import type { Role } from '../../types'
import Icon from './Icon'

const HINTS: Record<Role, { title: string; body: string }> = {
  admin: {
    title: 'Getting started',
    body: 'Open Approvals to review sign-up requests, then Classes to assign teachers and add courses. Reports gives you school-wide numbers and a CSV export.',
  },
  teacher: {
    title: 'Getting started',
    body: 'Use Attendance to take the register and Grades to enter marks for your classes. Alerts shows students who need attention, and Reports exports a CSV.',
  },
  student: {
    title: 'Welcome! 🎉',
    body: 'Your dashboard shows how you are doing. Earn badges for good attendance and marks. Tap 🔔 Alerts for messages from school and 📒 Report card to see or print your report.',
  },
  parent: {
    title: 'How to use this page',
    body: 'The three cards show attendance, marks and alerts in plain words. Use the big buttons to see details or open the report card. The A+ button at the top makes the text larger.',
  },
}

const storageKey = (role: Role) => `sms-hint-dismissed-${role}`

const wasDismissed = (role: Role): boolean => {
  try {
    return localStorage.getItem(storageKey(role)) === '1'
  } catch {
    return false
  }
}

/** A one-time tip on the dashboard. Once dismissed it stays hidden on this browser. */
const WelcomeHint = ({ role }: { role: Role }) => {
  const [hidden, setHidden] = useState(() => wasDismissed(role))

  if (hidden) return null

  const dismiss = () => {
    setHidden(true)
    try {
      localStorage.setItem(storageKey(role), '1')
    } catch {
      // storage blocked: the hint simply comes back next visit
    }
  }

  const { title, body } = HINTS[role]

  return (
    <section className="welcome-hint" aria-label="Tip">
      <div className="welcome-hint__text">
        <h2 className="welcome-hint__title">{title}</h2>
        <p>{body}</p>
      </div>
      <button type="button" className="welcome-hint__close btn-secondary" onClick={dismiss}>
        <Icon name="check" size={16} /> Got it
      </button>
    </section>
  )
}

export default WelcomeHint
