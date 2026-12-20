import type { Course, Grade, GradeLetter } from '../types'
import { refObject } from './refs'

/** Same bands as the server: A 90+, B 80+, C 70+, D 60+, otherwise F. */
export const letterFor = (percentage: number): GradeLetter => {
  if (percentage >= 90) return 'A'
  if (percentage >= 80) return 'B'
  if (percentage >= 70) return 'C'
  if (percentage >= 60) return 'D'
  return 'F'
}

export const gradePercent = (g: Pick<Grade, 'marks' | 'maxMarks'>): number =>
  Math.round((g.marks / g.maxMarks) * 1000) / 10

export interface CourseGradeGroup {
  courseId: string
  name: string
  code: string
  grades: Grade[]
  /** Mean of the individual percentages, one decimal. */
  average: number
}

/** Groups grades by course (sorted by course name) with a per-course average. */
export const groupGradesByCourse = (grades: readonly Grade[]): CourseGradeGroup[] => {
  const groups = new Map<string, CourseGradeGroup>()

  for (const grade of grades) {
    const course = refObject<Course>(grade.courseId)
    const courseId = course?._id ?? String(grade.courseId)
    const group = groups.get(courseId) ?? {
      courseId,
      name: course?.name ?? 'Unknown course',
      code: course?.code ?? '',
      grades: [],
      average: 0,
    }
    group.grades.push(grade)
    groups.set(courseId, group)
  }

  return [...groups.values()]
    .map((g) => ({
      ...g,
      average: Math.round((g.grades.reduce((sum, x) => sum + gradePercent(x), 0) / g.grades.length) * 10) / 10,
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}
