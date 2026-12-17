const DAY = 86400000

/**
 * Picks the one thing a student should do now, and the reason for it.
 * A running timer comes first, then work sent back, then near deadlines, late work, and the rest by date.
 */
export function pickFocus({ tasks, courses }, now = Date.now()) {
  const left = (task) => new Date(task.due_at) - now
  const rank = (task) => {
    if (task.state === 'in_progress') return 0
    if (task.state === 'returned') return left(task) < 3 * DAY ? 1 : 3
    if (task.state === 'overdue') return 4
    return left(task) < 3 * DAY ? 2 : 5
  }
  const possible = tasks
    .filter((task) => ['in_progress', 'returned', 'draft', 'open'].includes(task.state) || (task.state === 'overdue' && task.accepts_late))
    .filter((task) => task.type !== 'exam' || task.state === 'in_progress')
    .sort((a, b) => rank(a) - rank(b) || left(a) - left(b))
  if (possible.length) return { kind: 'task', task: possible[0], next: possible[1] ?? null }

  const behind = courses.filter((course) => course.progress < 100).sort((a, b) => a.progress - b.progress)[0]
  return behind ? { kind: 'lessons', course: behind } : { kind: 'clear' }
}
