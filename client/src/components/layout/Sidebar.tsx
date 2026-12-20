import { Fragment } from 'react'
import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '../../config/access'
import { useAuth } from '../../hooks/useAuth'
import { experienceFor } from '../../utils/ui'
import Icon, { iconForRoute } from '../ui/Icon'

/** Section headings, shown for staff only (they have the most pages). */
const STAFF_GROUP: Record<string, string> = {
  '/dashboard': 'Overview',
  '/students': 'Academics',
  '/classes': 'Academics',
  '/attendance': 'Academics',
  '/grades': 'Academics',
  '/alerts': 'Monitoring',
  '/reports': 'Monitoring',
  '/approvals': 'Administration',
  '/account': 'Account',
}

/** Emoji for the student look. Decorative, so hidden from screen readers. */
const STUDENT_EMOJI: Record<string, string> = {
  '/dashboard': '🏠',
  '/alerts': '🔔',
  '/report-card': '📒',
  '/account': '🙂',
}

/** Parents get plainer words. */
const PARENT_LABEL: Record<string, string> = {
  '/dashboard': 'Home',
  '/alerts': 'Alerts',
  '/account': 'My account',
}

const Sidebar = () => {
  const { user } = useAuth()

  if (!user) return null

  const experience = experienceFor(user.role)
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role))

  let lastGroup = ''

  return (
    <aside className="sidebar">
      <nav aria-label="Main navigation">
        <ul className="sidebar__list">
          {items.map((item) => {
            const group = experience === 'staff' ? STAFF_GROUP[item.to] : undefined
            const showHeading = group !== undefined && group !== lastGroup
            if (group) lastGroup = group
            const icon = iconForRoute(item.to)
            const emoji = experience === 'student' ? STUDENT_EMOJI[item.to] : undefined
            const label = experience === 'parent' ? (PARENT_LABEL[item.to] ?? item.label) : item.label

            return (
              <Fragment key={item.to}>
                {showHeading && (
                  <li className="sidebar__heading" aria-hidden="true">
                    {group}
                  </li>
                )}
                <li>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}
                  >
                    {emoji ? (
                      <span className="sidebar__emoji" aria-hidden="true">
                        {emoji}
                      </span>
                    ) : (
                      icon && <Icon name={icon} size={experience === 'parent' ? 24 : 18} />
                    )}
                    <span>{label}</span>
                  </NavLink>
                </li>
              </Fragment>
            )
          })}
        </ul>
      </nav>
    </aside>
  )
}

export default Sidebar
