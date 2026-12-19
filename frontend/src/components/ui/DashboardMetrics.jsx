import { useI18n } from '../../utils/i18n.js'

function mean(rows, select) {
  const values = rows.map(select).filter(Number.isFinite)
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null
}

export function DashboardMetrics({ counts, rates }) {
  const { num, pct, t } = useI18n()
  return (
    <dl className="dash-metrics" style={{ '--counts': counts.length, '--metrics': counts.length + rates.length }}>
      {counts.map(([label, value]) => (
        <div className="dash-count" key={label}><dt>{label}</dt><dd>{num(value)}</dd></div>
      ))}
      {rates.map(([label, value], index) => {
        const known = Number.isFinite(value)
        const fill = known ? Math.max(0, Math.min(100, value)) : 0
        return (
          <div key={label} className="dash-rate" style={{ '--ring': ['var(--accent)', 'var(--ring-teal, #177d74)', 'var(--chart-1)'][index] }}>
            <dt>{label}</dt>
            <dd>
              <svg viewBox="0 0 48 48" aria-hidden="true">
                <circle cx="24" cy="24" r="20" />
                {fill > 0 && <circle cx="24" cy="24" r="20" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - fill} />}
              </svg>
              {known ? pct(Math.round(value * 10) / 10) : <span title={t('لا توجد بيانات', 'No data')}>—</span>}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function LearningMetrics({ courses, teaching = false }) {
  const { t } = useI18n()
  if (!courses.length) return null
  const counts = teaching ? [
    [t('الشعب', 'Sections'), courses.length],
    [t('التسجيلات', 'Enrollments'), courses.reduce((sum, row) => sum + row.students_count, 0)],
  ] : [[t('المساقات', 'Courses'), courses.length]]
  const rows = teaching ? courses.filter((row) => row.students_count > 0) : courses
  return <DashboardMetrics counts={counts} rates={[
    [t('متوسط الحضور', 'Avg. attendance'), mean(rows, (row) => teaching ? row.attendance : row.attendance?.rate)],
    [t('متوسط العلامات', 'Avg. grade'), mean(rows, (row) => teaching ? row.average : row.grade)],
    [t('متوسط التقدم', 'Avg. progress'), mean(rows, (row) => row.progress)],
  ]} />
}
