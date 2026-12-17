import { useState } from 'react'
import { useI18n } from '../../../utils/i18n.js'

const WEEK = 7 * 24 * 60 * 60 * 1000

/** Where the current term stands, at the foot of the portal menu. */
export function TermCard({ term }) {
  const { t, name, num, fullDate } = useI18n()
  const [now] = useState(() => Date.now())
  const start = new Date(term.starts_on).getTime()
  const weeks = Math.max(1, Math.ceil((new Date(term.ends_on).getTime() - start) / WEEK))
  const week = Math.min(weeks, Math.max(1, Math.floor((now - start) / WEEK) + 1))
  return (
    <div className="term-card">
      <strong>{name(term)}</strong>
      <p>{t(`الأسبوع ${num(week)} من ${num(weeks)}`, `Week ${week} of ${weeks}`)}</p>
      <div className="term-weeks" aria-hidden>{Array.from({ length: weeks }, (_, i) => <i key={i} className={i + 1 < week ? 'past' : i + 1 === week ? 'now' : ''} />)}</div>
      <p>{t('ينتهي', 'Ends')} {fullDate(term.ends_on)}</p>
    </div>
  )
}
