import { useAuth } from '../../hooks/useAuth'
import { useTextSize, type TextSize } from '../../hooks/useTextSize'
import { useTheme } from '../../hooks/useTheme'
import { ROLE_LABEL, ROLE_TONE } from '../../utils/ui'
import Badge from '../ui/Badge'
import Icon from '../ui/Icon'

const SIZE_LABEL: Record<TextSize, string> = { normal: 'Normal', large: 'Large', xlarge: 'Extra large' }

const Navbar = () => {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const isParent = user?.role === 'parent'
  const { size, cycle } = useTextSize(isParent)

  if (!user) return null

  const nextLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
  const isStudent = user.role === 'student'

  return (
    <header className="navbar" data-role={user.role}>
      <span className="navbar__brand">
        {isStudent && (
          <span className="navbar__logo" aria-hidden="true">
            🎒
          </span>
        )}
        Student Monitoring
      </span>
      <div className="navbar__user">
        {isParent && (
          <button
            type="button"
            className="navbar__text-size"
            onClick={cycle}
            aria-label={`Text size: ${SIZE_LABEL[size]}. Press to change.`}
            title="Change text size"
          >
            <span aria-hidden="true">A+</span>
          </button>
        )}
        <button
          type="button"
          className="navbar__icon-btn"
          onClick={toggleTheme}
          aria-label={nextLabel}
          title={nextLabel}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
        <span className="navbar__name">{user.name}</span>
        <button type="button" className="navbar__logout" onClick={() => void logout()}>
          Log out
        </button>
      </div>
    </header>
  )
}

export default Navbar
