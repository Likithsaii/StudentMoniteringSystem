import { useState } from 'react'
import api from '../api/axios'
import { AddCourseModal, AssignTeacherModal, EditCourseModal, RemoveAssignmentModal } from '../components/classes/ClassModals'
import ConfirmModal from '../components/ui/ConfirmModal'
import Badge from '../components/ui/Badge'
import { SkeletonGroup, SkeletonList } from '../components/ui/Skeleton'
import { useAuth } from '../hooks/useAuth'
import { useFetch } from '../hooks/useFetch'
import type { ClassSummary } from '../types'
import '../styles/pages.css'
import { useToast } from '../context/ToastContext'

type Pair = { class: string; section: string }
type Dialog =
  | { kind: 'course'; preset?: Pair }
  | { kind: 'assign'; preset?: Pair }
  | { kind: 'remove'; assignmentId: string; teacherName: string; classLabel: string }
  | { kind: 'editCourse'; course: ClassSummary['courses'][number]; cls: Pair }
  | { kind: 'deleteCourse'; course: ClassSummary['courses'][number] }
  | null

const ClassesPage = () => {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const { data, loading, error, refetch } = useFetch<ClassSummary[]>('/classes')
  const [dialog, setDialog] = useState<Dialog>(null)
  const { notify } = useToast()

  const classes = data ?? []
  const canAddAny = isAdmin || classes.some((c) => c.canAddCourse)

  const onDone = (message: string) => {
    setDialog(null)
    notify(message)
    refetch()
  }

  return (
    <div className="page">
      <header className="page__header">
        <div>
          <h1 className="page__title">Classes</h1>
          <p className="page__subtitle">
            {isAdmin
              ? 'Assign teachers to classes and add courses. Students are enrolled in every course of their class.'
              : 'Your classes. You can add courses to the classes you are assigned to.'}
          </p>
        </div>
        <div className="row-actions">
          {isAdmin && (
            <button type="button" className="btn-secondary" onClick={() => setDialog({ kind: 'assign' })}>
              Assign teacher
            </button>
          )}
          {canAddAny && (
            <button type="button" className="btn-primary" onClick={() => setDialog({ kind: 'course' })}>
              Add course
            </button>
          )}
        </div>
      </header>
      {error && (
        <p className="banner banner--error" role="alert">
          {error}
        </p>
      )}

      {loading && !data ? (
        <SkeletonGroup label="Loading classes">
          <SkeletonList items={3} />
        </SkeletonGroup>
      ) : classes.length === 0 ? (
        <p className="empty-note">
          {isAdmin
            ? 'No classes yet. Assign a teacher or add a course to create one.'
            : 'You are not assigned to any class yet. Ask an administrator to assign you.'}
        </p>
      ) : (
        <ul className="class-grid">
          {classes.map((c) => {
            const classLabel = `${c.class}-${c.section}`
            return (
              <li key={classLabel} className="class-card">
                <section aria-label={`Class ${classLabel}`}>
                  <header className="class-card__header">
                    <h2 className="class-card__title">Class {classLabel}</h2>
                    <Badge tone="neutral">
                      {c.students} student{c.students === 1 ? '' : 's'}
                    </Badge>
                  </header>

                  <h3 className="class-card__label">Teachers</h3>
                  {c.teachers.length === 0 ? (
                    <p className="empty-note">No teacher assigned</p>
                  ) : (
                    <ul className="chip-list">
                      {c.teachers.map((t) => (
                        <li key={t.assignmentId} className="chip">
                          {t.name}
                          {isAdmin && (
                            <button
                              type="button"
                              className="chip__remove"
                              aria-label={`Remove ${t.name} from ${classLabel}`}
                              onClick={() =>
                                setDialog({ kind: 'remove', assignmentId: t.assignmentId, teacherName: t.name, classLabel })
                              }
                            >
                              ×
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  <h3 className="class-card__label">Courses</h3>
                  {c.courses.length === 0 ? (
                    <p className="empty-note">No courses yet</p>
                  ) : (
                    <ul className="class-card__courses">
                      {c.courses.map((course) => (
                        <li key={course._id} className="class-card__course-row">
                          <span>
                            <span className="class-card__course">{course.name}</span>{' '}
                            <span className="class-card__meta">
                              {course.code} · {course.teacherName ?? 'No teacher'}
                              {course.teacherId === user?._id && ' (you)'}
                            </span>
                          </span>
                          {isAdmin && (
                            <span className="row-actions">
                              <button
                                type="button"
                                className="link-button class-card__link"
                                onClick={() => setDialog({ kind: 'editCourse', course, cls: c })}
                                aria-label={`Edit ${course.name}`}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="link-button class-card__link class-card__link--danger"
                                onClick={() => setDialog({ kind: 'deleteCourse', course })}
                                aria-label={`Delete ${course.name}`}
                              >
                                Delete
                              </button>
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

                  <footer className="class-card__actions">
                    {c.canAddCourse && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => setDialog({ kind: 'course', preset: c })}
                        aria-label={`Add course to ${classLabel}`}
                      >
                        Add course
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => setDialog({ kind: 'assign', preset: c })}
                        aria-label={`Assign teacher to ${classLabel}`}
                      >
                        Assign teacher
                      </button>
                    )}
                    {!isAdmin && !c.canAddCourse && (
                      <span className="class-card__meta">You teach here but are not assigned, so you can't add courses.</span>
                    )}
                  </footer>
                </section>
              </li>
            )
          })}
        </ul>
      )}

      {dialog?.kind === 'course' && (
        <AddCourseModal
          isAdmin={isAdmin}
          preset={dialog.preset}
          allowedClasses={classes}
          onClose={() => setDialog(null)}
          onDone={onDone}
        />
      )}
      {dialog?.kind === 'assign' && (
        <AssignTeacherModal preset={dialog.preset} classes={classes} onClose={() => setDialog(null)} onDone={onDone} />
      )}
      {dialog?.kind === 'editCourse' && (
        <EditCourseModal course={dialog.course} cls={dialog.cls} onClose={() => setDialog(null)} onDone={onDone} />
      )}
      {dialog?.kind === 'deleteCourse' && (
        <ConfirmModal
          title={`Delete ${dialog.course.name}?`}
          confirmLabel="Delete course"
          busyLabel="Deleting…"
          danger
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api.delete(`/courses/${dialog.course._id}`)
            onDone(`${dialog.course.name} was deleted.`)
          }}
        >
          <p>
            {dialog.course.name} ({dialog.course.code}) will be removed. A course that already has attendance or grades
            cannot be deleted, so its history is never lost; edit it instead.
          </p>
        </ConfirmModal>
      )}
      {dialog?.kind === 'remove' && (
        <RemoveAssignmentModal
          assignmentId={dialog.assignmentId}
          teacherName={dialog.teacherName}
          classLabel={dialog.classLabel}
          onClose={() => setDialog(null)}
          onDone={onDone}
        />
      )}
    </div>
  )
}

export default ClassesPage
