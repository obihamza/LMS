import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Button, Empty, IconButton, Load, PageHead } from '../../../components/ui/ui.jsx'
import { communicationApi } from '../communicationSlice.js'
import { dayKey } from '../../../utils/dates.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

export function CalendarPage() {
  const i18n = useI18n()
  const { courseLabel, t, lang, month: monthName, day, time, num, weekday } = i18n
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1))
  const [kind, setKind] = useState('all')
  const days = useMemo(() => {
    const first = addDays(month, -month.getDay())
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
    const weeks = Math.ceil((month.getDay() + last.getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i))
  }, [month])
  const query = useQuery(communicationApi, 'calendar', { from: days[0].toISOString(), to: addDays(days.at(-1), 1).toISOString() })
  const kinds = { class: t('محاضرة', 'Class'), event: t('حدث جامعي', 'University event'), ...assessmentType(t) }
  const move = (step) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + step, 1))
  const [Previous, Next] = lang === 'ar' ? [CaretRight, CaretLeft] : [CaretLeft, CaretRight]
  const [today] = useState(() => dayKey(new Date()))
  const label = (item) => `${kinds[item.kind]}: ${item.course ? i18n.name(item.course) : ''} ${courseLabel(item.title) ?? ''}`.trim()

  return (
    <>
      <PageHead title={t('التقويم', 'Calendar')} text={t('المحاضرات ومواعيد التسليم والامتحانات وأحداث الجامعة.', 'Classes, deadlines, exams and university events.')} />
      <section className="panel">
        <div className="panel-head">
          <div className="row">
            <IconButton label={t('الشهر السابق', 'Previous month')} onClick={() => move(-1)}><Previous size={18} /></IconButton>
            <h2 aria-live="polite">{monthName(month)}</h2>
            <IconButton label={t('الشهر التالي', 'Next month')} onClick={() => move(1)}><Next size={18} /></IconButton>
            <Button small onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>{t('اليوم', 'Today')}</Button>
          </div>
          <select className="input" style={{ width: 'auto' }} aria-label={t('نوع الموعد', 'Type')} value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">{t('كل المواعيد', 'Everything')}</option>{Object.entries(kinds).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </div>
        <Load query={query}>
          {({ items }) => {
            const byDay = Object.groupBy(items.filter((i) => kind === 'all' || i.kind === kind), (i) => dayKey(i.starts_at))
            const active = days.filter((d) => d.getMonth() === month.getMonth() && byDay[dayKey(d)])
            return (
              <>
                <div className="calendar">
                  {days.slice(0, 7).map((d) => <div key={d.getDay()} className="dow">{weekday(d)}</div>)}
                  {days.map((d) => (
                    <div key={d.getTime()} className={`day ${d.getMonth() === month.getMonth() ? '' : 'outside'} ${dayKey(d) === today ? 'today' : ''}`}>
                      <span className="num">{num(d.getDate())}</span>
                      {(byDay[dayKey(d)] ?? []).map((i) => <Link key={i.id} to={i.link} className={i.kind} title={`${time(i.starts_at)} ${label(i)}`}>{i.course && i.kind === 'class' ? i18n.name(i.course) : courseLabel(i.title)}</Link>)}
                    </div>
                  ))}
                </div>
                <div className="agenda">
                  {active.length === 0 && <Empty title={t('لا مواعيد في هذا الشهر', 'Nothing this month')} />}
                  {active.map((d) => (
                    <section key={d.getTime()}>
                      <h3 className="day-title">{day(d)}</h3>
                      <ul className="timeline">{byDay[dayKey(d)].map((i) => <li key={i.id} className={i.kind}><time>{time(i.starts_at)}</time><span className="tick" /><div><Link to={i.link}>{i.course ? i18n.name(i.course) : courseLabel(i.title)}</Link><div className="muted small">{kinds[i.kind]}{i.course && i.title && `: ${courseLabel(i.title)}`}{i.room && ` · ${courseLabel(i.room)}`}</div></div></li>)}</ul>
                    </section>
                  ))}
                </div>
              </>
            )
          }}
        </Load>
      </section>
    </>
  )
}
