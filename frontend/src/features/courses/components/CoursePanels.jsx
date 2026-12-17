import { useId, useRef, useState } from 'react'
import { useI18n } from '../../../utils/i18n.js'
import { Photo } from '../../../components/common/Architecture.jsx'
import { facultyColor, toneOf } from '../../../utils/courseMedia.js'
import { Button } from '../../../components/ui/ui.jsx'

/**
 * Tall course panels side by side. One is always open; hovering, tapping or focusing another
 * widens it while the rest stay in view. The text inside never reflows, because its width is
 * fixed before the panel opens.
 * items: [{ id, code, title, by, text, facts: [[label, value]], meter, to, action, badge }]
 */
export function CoursePanels({ items, label }) {
  const { t } = useI18n()
  const base = useId()
  const [open, setOpen] = useState(items[0]?.id)
  const waiting = useRef(0)
  const current = items.some((i) => i.id === open) ? open : items[0]?.id

  const enter = (event, id) => {
    if (event.pointerType !== 'mouse') return
    clearTimeout(waiting.current)
    waiting.current = setTimeout(() => setOpen(id), 90)
  }
  const move = (event, index) => {
    const ahead = { ArrowDown: 1, ArrowUp: -1, ArrowRight: document.dir === 'rtl' ? -1 : 1, ArrowLeft: document.dir === 'rtl' ? 1 : -1 }[event.key]
    const next = items[index + ahead]
    if (!next) return
    event.preventDefault()
    setOpen(next.id)
    document.getElementById(`${base}-${next.id}`).focus()
  }

  return (
    <div className="cpanels-box"><ul className="cpanels" aria-label={label} style={{ '--count': items.length }} onPointerLeave={() => clearTimeout(waiting.current)}>
      {items.map((item, index) => {
        const isOpen = item.id === current
        return (
          <li key={item.id} className={`cpanel tone-${toneOf(item.code)}${isOpen ? ' open' : ''}`} style={facultyColor(item.code)} onPointerEnter={(e) => enter(e, item.id)}>
            <div className="cpanel-art"><Photo code={item.code} eager /></div>
            <button type="button" id={`${base}-${item.id}`} className="cpanel-tab" aria-expanded={isOpen} aria-controls={`${base}-${item.id}-body`} onClick={() => setOpen(item.id)} onKeyDown={(e) => move(e, index)}>
              <span className="cpanel-code">{item.code}</span>
              <span className="cpanel-name">{item.title}</span>
              {item.badge && <span className="cpanel-badge">{item.badge}</span>}
            </button>
            <div className="cpanel-clip">
              <div className="cpanel-body" id={`${base}-${item.id}-body`} inert={!isOpen}>
                <h3>{item.title}</h3>
                <p className="cpanel-by">{item.by}</p>
                {item.text && <p className="cpanel-text">{item.text}</p>}
                {item.meter && (
                  <div className="cpanel-meter" role="img" aria-label={`${item.meter.label}: ${item.meter.display}`}>
                    <div><span>{item.meter.label}</span><strong className="num">{item.meter.display}</strong></div>
                    <span><span style={{ width: `${item.meter.value ?? 0}%` }} /></span>
                  </div>
                )}
                <dl>{item.facts.map(([term, value, note]) => <div key={term}><dt>{term}</dt><dd>{value ?? t('لا يوجد', 'None')}{note && <small>{note}</small>}</dd></div>)}</dl>
                <div className="row"><Button to={item.to}>{item.action}</Button>{item.more}</div>
              </div>
            </div>
          </li>
        )
      })}
    </ul></div>
  )
}
