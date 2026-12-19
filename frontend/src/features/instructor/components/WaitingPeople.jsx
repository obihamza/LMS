import { apiBase } from '../../../services/api.js'
import { useState } from 'react'
import { useAction } from '../../../hooks/useApi.js'
import { instructorApi } from '../instructorSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { waitingKind } from '../../../utils/labels.js'
import { Avatar, Button, Empty, Panel, Status } from '../../../components/ui/ui.jsx'

const SHORT = 6

function Item({ item, person, onDone }) {
  const { courseLabel, t, name, num, ago, dateTime } = useI18n()
  const [decide, busy] = useAction(instructorApi, 'excuse')
  const answer = async (decision) => {
    if ((await decide({ id: item.id, body: { decision } })).ok) onDone()
  }
  const course = item.course && name(item.course)
  if (item.kind === 'submission') {
    return (
      <div className="wait-item">
        <div className="grow"><p>{courseLabel(item.title)} {item.attempt > 1 && <Status value={[t(`نسخة ${num(item.attempt)}`, `Version ${item.attempt}`), 'info']} />} {item.is_late && <Status value={[t('متأخر', 'Late'), 'warn']} />}</p><p className="meta">{course} · {t('سلّم', 'Handed in')} {ago(item.since)}</p></div>
        <Button small to={`/app/grading/${item.id}`}>{t('صحّح', 'Grade')}</Button>
      </div>
    )
  }
  if (item.kind === 'excuse') {
    return (
      <div className="wait-item">
        <div className="grow"><p>{t('عذر عن غياب', 'Excuse for')} {dateTime(item.absent_on)}</p><p className="prose quote">{item.text}</p><p className="meta">{course}{item.has_file && <> · <a href={`${apiBase}/instructor/attendance/${item.id}/file`}>{t('تنزيل الوثيقة', 'Download document')}</a></>}</p></div>
        <div className="row"><Button small busy={busy} onClick={() => answer('accepted')}>{t('قبول', 'Accept')}</Button><Button small variant="danger" busy={busy} onClick={() => answer('rejected')}>{t('رفض', 'Reject')}</Button></div>
      </div>
    )
  }
  return (
    <div className="wait-item">
      <div className="grow"><p className="prose quote">{item.text}</p><p className="meta">{item.count > 1 ? t(`رسائل غير مقروءة: ${num(item.count)}`, `${item.count} unread messages`) : t('رسالة', 'Message')} · {ago(item.since)}</p></div>
      <Button small to={`/app/messages/${person.id}`}>{t('ردّ', 'Reply')}</Button>
    </div>
  )
}

/** Everyone waiting for the instructor, one row per person, longest wait first. */
export function WaitingPeople({ waiting, onDone }) {
  const { t, num } = useI18n()
  const [kind, setKind] = useState('')
  const [all, setAll] = useState(false)
  const kinds = waitingKind(t)
  const present = Object.keys(kinds).filter((key) => waiting.counts[key] > 0)
  // The last excuse may have just been answered while its filter was on.
  const active = present.includes(kind) ? kind : ''
  const people = active ? waiting.people.map((p) => ({ ...p, items: p.items.filter((i) => i.kind === active) })).filter((p) => p.items.length) : waiting.people
  const shown = all ? people : people.slice(0, SHORT)
  return (
    <Panel title={t('من ينتظرك؟', 'Who is waiting for you?')} action={people.length > 0 && <span className="muted small">{t('الأطول انتظاراً أولاً', 'Longest wait first')}</span>} flush>
      {present.length > 1 && (
        <div className="tabs wait-tabs" role="group" aria-label={t('تصفية', 'Filter')}>
          {['', ...present].map((key) => <button key={key} type="button" aria-pressed={active === key} className={active === key ? 'active' : ''} onClick={() => setKind(key)}>{key ? kinds[key] : t('الكل', 'All')} <span className="num">({num(key ? waiting.counts[key] : waiting.people.length)})</span></button>)}
        </div>
      )}
      {people.length ? (
        <ul className="list waiting">
          {shown.map((p) => <li key={p.id}><Avatar name={p.name} photo={p.photo} /><div className="grow"><strong>{p.name}</strong>{p.items.map((item) => <Item key={`${item.kind}${item.id}`} item={item} person={p} onDone={onDone} />)}</div></li>)}
        </ul>
      ) : <Empty title={t('لا أحد ينتظرك', 'Nobody is waiting')} text={t('لا تصحيح ولا أعذار ولا رسائل جديدة.', 'No grading, excuses or new messages.')} />}
      {people.length > SHORT && <div className="panel-body"><Button small onClick={() => setAll(!all)}>{all ? t('عرض أقل', 'Show fewer') : t(`عرض الكل (${num(people.length)})`, `Show all (${people.length})`)}</Button></div>}
    </Panel>
  )
}
