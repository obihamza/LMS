import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { PagedList, Button, Field, Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { instructorApi } from '../instructorSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { attendanceStatus } from '../../../utils/labels.js'

function Sheet({ data }) {
  const { t, num } = useI18n()
  const navigate = useNavigate()
  const { session, students } = data
  const [records, setRecords] = useState(() => Object.fromEntries(students.map((s) => [s.id, s.status])))
  const [topic, setTopic] = useState(session.topic ?? '')
  const [save, busy] = useAction(instructorApi, 'saveSession')
  const marked = Object.values(records).filter(Boolean).length
  const submit = async () => {
    const r = await save({ id: session.id, body: { topic, records: Object.fromEntries(Object.entries(records).filter(([, v]) => v)) } })
    if (r.ok) navigate(`/app/sections/${session.section_id}/attendance`)
  }
  return (
    <div className="stack">
      <Panel><div className="row between" style={{ alignItems: 'flex-end' }}><Field className="grow" label={t('موضوع اللقاء', 'Topic')} maxLength={190} value={topic} onChange={(e) => setTopic(e.target.value)} /><Button onClick={() => setRecords((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v ?? 'present'])))}>{t('الباقون حاضرون', 'Mark the rest present')}</Button></div></Panel>
      <Panel flush>
        <PagedList items={students}>{(visible) => (
          <ul className="list roster">
            {visible.map((s) => (
              <li key={s.id}>
                <div className="grow"><strong>{s.name}</strong><p className="meta num">{s.student_number}</p></div>
                <fieldset className="attend" aria-label={s.name}>{Object.entries(attendanceStatus(t)).map(([key, [label]]) => <label key={key} className={key}><input className="sr-only" type="radio" name={`s${s.id}`} checked={records[s.id] === key} onChange={() => setRecords((r) => ({ ...r, [s.id]: key }))} />{label}</label>)}</fieldset>
              </li>
            ))}
          </ul>
        )}</PagedList>
      </Panel>
      <div className="row between"><span className="muted num">{t(`سُجل ${num(marked)} من ${num(students.length)}`, `${marked} of ${students.length} marked`)}</span><Button variant="primary" busy={busy} disabled={!marked} onClick={submit}>{t('حفظ الحضور', 'Save attendance')}</Button></div>
    </div>
  )
}

export function SessionPage() {
  const { id } = useParams()
  const { courseLabel, t, dateTime } = useI18n()
  const query = useQuery(instructorApi, 'session', id)
  return <Load query={query}>{(data) => <><p className="small"><Link to={`/app/sections/${data.session.section_id}/attendance`}>{t('الحضور', 'Attendance')}</Link></p><PageHead title={t('تسجيل الحضور', 'Record attendance')} text={`${dateTime(data.session.starts_at)}${data.session.room ? ` · ${courseLabel(data.session.room)}` : ''}`} /><Sheet key={data.session.id} data={data} /></>}</Load>
}
