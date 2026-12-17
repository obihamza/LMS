/** Letter band for a score, using the course's own scale. */
export const bandFor = (scale, score) => [...scale].sort((a, b) => b.min - a.min).find((band) => score >= band.min) ?? scale.at(-1)

/** Points already secured and weight still open, both out of 100. */
export function standing(assessments) {
  const graded = assessments.filter((a) => a.score !== null)
  const earned = graded.reduce((sum, a) => sum + (a.score / a.max_score) * a.weight, 0)
  const open = assessments.reduce((sum, a) => sum + a.weight, 0) - graded.reduce((sum, a) => sum + a.weight, 0)
  return { earned, open }
}

/** Average needed on the remaining work to finish at `target`. Null when nothing remains. */
export const neededAverage = ({ earned, open }, target) => (open > 0 ? ((target - earned) / open) * 100 : null)

/** Cumulative GPA if the current courses end with the given scores. */
export function projectedGpa({ points, attempted_hours: hours }, courses) {
  const added = courses.reduce((sum, c) => sum + c.hours, 0)
  const total = hours + added
  return total ? (points + courses.reduce((sum, c) => sum + bandFor(c.scale, c.score).points * c.hours, 0)) / total : null
}
