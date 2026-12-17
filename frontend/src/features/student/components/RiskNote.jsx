import { Link } from 'react-router-dom'
import { useI18n } from '../../../utils/i18n.js'
import { riskReason } from '../../../utils/labels.js'
import { Note } from '../../../components/ui/ui.jsx'

/** Says which record caused the alert and links to the place where it can be fixed. */
export function RiskNote({ course, risk, to }) {
  const { t, name } = useI18n()
  return (
    <Note tone="warn">
      <strong>{to ? <Link to={to}>{name(course)}</Link> : name(course)}</strong>
      <ul>{risk.reasons.map((r) => <li key={r.code}>{riskReason(t, r)}</li>)}</ul>
    </Note>
  )
}
