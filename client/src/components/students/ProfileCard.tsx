import type { Student, User } from '../../types'
import { formatDate } from '../../utils/format'
import { refObject } from '../../utils/refs'
import Badge from '../ui/Badge'

const ProfileCard = ({ student }: { student: Student }) => {
  const account = refObject<User>(student.userId)
  const parent = refObject<User>(student.parentId)
  const initials = (account?.name ?? '?')
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <section className="profile-card" aria-label="Student profile">
      <div className="profile-card__avatar" aria-hidden="true">
        {initials}
      </div>

      <div className="profile-card__main">
        <h2 className="profile-card__name">
          {account?.name ?? 'Unknown student'}{' '}
          <Badge tone={student.isActive ? 'success' : 'neutral'}>{student.isActive ? 'Active' : 'Inactive'}</Badge>
        </h2>

        <dl className="profile-card__details">
          <div>
            <dt>Roll number</dt>
            <dd>{student.rollNumber}</dd>
          </div>
          <div>
            <dt>Class</dt>
            <dd>
              {student.class}-{student.section}
            </dd>
          </div>
          <div>
            <dt>Parent</dt>
            <dd>{parent ? `${parent.name} (${parent.email})` : 'Not linked'}</dd>
          </div>
          <div>
            <dt>Admission date</dt>
            <dd>{formatDate(student.admissionDate)}</dd>
          </div>
          <div>
            <dt>Date of birth</dt>
            <dd>{formatDate(student.dateOfBirth)}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{account?.email ?? '—'}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

export default ProfileCard
