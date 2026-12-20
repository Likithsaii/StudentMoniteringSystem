import type { StudentStats } from '../types'

export interface Achievement {
  id: string
  emoji: string
  title: string
  description: string
}

/** Badges for the student dashboard, worked out from numbers the dashboard already has. */
export const getAchievements = (stats: StudentStats): Achievement[] => {
  const badges: Achievement[] = []
  const { attendancePercentage: att, averageGrade: avg, unreadAlerts } = stats

  if (att !== null && att >= 95) {
    badges.push({ id: 'attendance-star', emoji: '🌟', title: 'Attendance star', description: 'Present 95% of the time or more' })
  } else if (att !== null && att >= 85) {
    badges.push({ id: 'regular', emoji: '📅', title: 'Regular learner', description: 'Present 85% of the time or more' })
  }

  if (avg !== null && avg >= 90) {
    badges.push({ id: 'top-scorer', emoji: '🏆', title: 'Top scorer', description: 'Average grade of 90% or more' })
  } else if (avg !== null && avg >= 75) {
    badges.push({ id: 'great-marks', emoji: '🎯', title: 'Great marks', description: 'Average grade of 75% or more' })
  }

  if (att !== null && avg !== null && unreadAlerts === 0) {
    badges.push({ id: 'all-clear', emoji: '✅', title: 'All clear', description: 'No unread alerts' })
  }

  return badges
}

/** A short cheerful line for the greeting. */
export const getEncouragement = (stats: StudentStats): string => {
  const { attendancePercentage: att, averageGrade: avg } = stats
  if (att === null && avg === null) return 'Your school journey starts here. Check back once your teachers add records.'
  if (avg !== null && avg >= 75 && (att === null || att >= 85)) return 'You are doing brilliantly. Keep it up!'
  if ((att !== null && att < 75) || (avg !== null && avg < 40)) return 'Every day is a fresh start. Ask your teacher if you need a hand.'
  return 'Nice work so far. Let us keep going!'
}
