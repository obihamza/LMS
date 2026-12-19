import { apiBase } from '../../../../services/api.js'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useForm, useQuery } from '../../../../hooks/useApi.js'
import { PagedList, Button, Field, Load, Modal, Panel, Status, Table } from '../../../../components/ui/ui.jsx'
import { instructorApi } from '../../instructorSlice.js'
import { fromInput } from '../../../../utils/dates.js'
import { useI18n } from '../../../../utils/i18n.js'

function SessionForm({ section, onClose, onDone }) {
  const { t } = useI18n()
  const form = useForm({ starts_at: '', ends_at: '', room: '', topic: '' })
  const [save, busy] = useAction(instructorApi, 'addSession')
  const submit = async (e) => {
    e.preventDefault()
    const r = await save({ id: section.id, body: { ...form.values, starts_at: fromInput(form.values.starts_at), ends_at: fromInput(form.values.ends_at) } })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return <Modal title={t('لقاء جديد', 'New meeting')} onClose={onClose}><form className="stack" onSubmit={submit}><div className="form-grid"><Field label={t('البداية', 'Starts')} type="datetime-local" required {...form.bind('starts_at')} /><Field label={t('النهاية', 'Ends')} type="datetime-local" required {...form.bind('ends_at')} /><Field label={t('القاعة', 'Room')} maxLength={60} {...form.bind('room')} /><Field label={t('الموضوع', 'Topic')} maxLength={190} {...form.bind('topic')} /></div><div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div></form></Modal>
}

export function AttendanceTab({ section }) {
  const { t, num, pct, dateTime, of } = useI18n()
  const query = useQuery(instructorApi, 'attendance', section.id)
  const [adding, setAdding] = useState(false)
  const [decide, busy] = useAction(instructorApi, 'excuse')
  const answer = async (id, decision) => {
    if ((await decide({ id, body: { decision } })).ok) query.reload()
  }
  return (
    <Load query={query}>
      {({ sessions, students, excuses, limit }) => {
        const now = new Date()
        const past = sessions.filter((s) => new Date(s.starts_at) <= now).toReversed()
        const next = sessions.filter((s) => new Date(s.starts_at) > now)
        const columns = [
          { key: 'at', label: t('اللقاء', 'Meeting'), render: (s) => dateTime(s.starts_at) }, { key: 'topic', label: t('الموضوع', 'Topic') }, { key: 'room', label: t('القاعة', 'Room') },
          { key: 'state', label: t('الحضور', 'Attendance'), render: (s) => (s.records_count ? t(`سُجل، الغائبون ${num(s.absent_count)}`, `Recorded, ${s.absent_count} absent`) : <Status value={[t('لم يُسجل', 'Not recorded'), new Date(s.starts_at) <= now ? 'warn' : 'idle']} />) },
          { key: 'go', label: '', render: (s) => <Button small to={`/app/sessions/${s.id}`}>{s.records_count ? t('تعديل', 'Edit') : t('تسجيل', 'Record')}</Button> },
        ]
        return (
          <div className="stack">
            <div><Button variant="primary" onClick={() => setAdding(true)}>{t('لقاء جديد', 'New meeting')}</Button></div>
            {excuses.length > 0 && <Panel title={t('أعذار تنتظر قرارك', 'Excuses to review')} flush><PagedList items={excuses}>{(visible) => <ul className="list">{visible.map((x) => <li key={x.id}><div className="grow"><strong>{x.student.name}</strong><p className="meta">{dateTime(x.class_session.starts_at)}</p><p>{x.excuse_text}</p>{x.has_file && <a href={`${apiBase}/instructor/attendance/${x.id}/file`}>{t('تنزيل الوثيقة', 'Download document')}</a>}</div><Button small busy={busy} onClick={() => answer(x.id, 'accepted')}>{t('قبول', 'Accept')}</Button><Button small variant="danger" busy={busy} onClick={() => answer(x.id, 'rejected')}>{t('رفض', 'Reject')}</Button></li>)}</ul>}</PagedList></Panel>}
            <Panel title={t('اللقاءات السابقة', 'Past meetings')} flush><Table rows={past} columns={columns} empty={t('لا لقاءات سابقة', 'No past meetings')} /></Panel>
            <Panel title={t('ملخص الطلبة', 'Student summary')} action={<span className="muted small">{t(`حد الغياب ${num(limit)}%`, `Absence limit ${limit}%`)}</span>} flush>
              <Table rows={students} columns={[
                { key: 'name', label: t('الطالب', 'Student'), render: (s) => <Link to={`/app/messages/${s.id}`}>{s.name}</Link> }, { key: 'rate', label: t('النسبة', 'Rate'), num: true, render: (s) => pct(s.summary?.rate) },
                { key: 'absent', label: t('غياب', 'Absent'), num: true, render: (s) => (s.summary ? of(s.summary.absent, s.summary.allowed) : '—') }, { key: 'late', label: t('تأخر', 'Late'), num: true, render: (s) => num(s.summary?.late) }, { key: 'excused', label: t('بعذر', 'Excused'), num: true, render: (s) => num(s.summary?.excused) },
                { key: 'state', label: t('الحالة', 'Status'), render: (s) => s.summary && <Status value={s.summary.absent > s.summary.allowed ? [t('تجاوز الحد', 'Over limit'), 'bad'] : s.summary.remaining <= 1 ? [t('قريب من الحد', 'Near limit'), 'warn'] : [t('ضمن الحد', 'Within limit'), 'ok']} /> },
              ]} />
            </Panel>
            {next.length > 0 && <details className="data"><summary>{t(`اللقاءات القادمة (${num(next.length)})`, `Upcoming meetings (${next.length})`)}</summary><Panel flush><Table rows={next} columns={columns} /></Panel></details>}
            {adding && <SessionForm section={section} onClose={() => setAdding(false)} onDone={() => { setAdding(false); query.reload() }} />}
          </div>
        )
      }}
    </Load>
  )
}
