import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Button, Confirm, Empty, Load, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

export function EnrollmentsPage() {
  const { id } = useParams()
  const { t, num } = useI18n()
  const [search, setSearch] = useState('')
  const settled = useDebounced(search.trim())
  const query = useQuery(adminApi, 'enrollments', { id })
  const found = useQuery(adminApi, 'enrollments', settled.length > 1 ? { id, search: settled } : false)
  const [enroll, enrolling] = useAction(adminApi, 'enroll')
  const [withdraw, withdrawing] = useAction(adminApi, 'withdraw')
  const [removing, setRemoving] = useState(null)
  const states = { enrolled: [t('مسجل', 'Enrolled'), 'ok'], completed: [t('أكمل المساق', 'Completed'), 'info'], withdrawn: [t('منسحب', 'Withdrawn'), 'idle'] }
  return (
    <>
      <p className="small"><Link to="/app/sections">{t('الشعب والتسجيل', 'Sections and enrolment')}</Link></p>
      <PageHead title={t('طلبة الشعبة', 'Section students')} />
      <div className="grid cols-main">
        <Load query={query}>
          {({ enrollments }) => <Panel title={t(`السجل (${num(enrollments.length)})`, `Records (${enrollments.length})`)} flush><Table rows={enrollments} empty={t('لا طلبة بعد', 'No students yet')} columns={[
            { key: 'name', label: t('الطالب', 'Student'), render: (e) => <><Link to={`/app/students/${e.student.id}`}>{e.student.name}</Link><br /><span className="muted small num">{e.student.student_profile?.student_number}</span></> }, { key: 'status', label: t('الحالة', 'Status'), render: (e) => <Status value={states[e.status]} /> }, { key: 'final', label: t('النهائية', 'Final'), num: true, render: (e) => num(e.final_score) },
            { key: 'act', label: '', render: (e) => e.status === 'enrolled' && <Button small variant="danger" onClick={() => setRemoving(e)}>{t('سحب', 'Withdraw')}</Button> },
          ]} /></Panel>}
        </Load>
        <Panel title={t('تسجيل طالب', 'Enrol a student')}>
          <input className="input" type="search" aria-label={t('بحث عن طالب', 'Find a student')} placeholder={t('الاسم أو الرقم الجامعي', 'Name or student number')} value={search} onChange={(e) => setSearch(e.target.value)} />
          <p className="muted small" style={{ margin: '8px 0' }}>{t('تُطبق شروط السعة والمتطلب السابق.', 'Capacity and prerequisite rules apply.')}</p>
          {settled.length > 1 && found.data && (found.data.matches.length ? <ul className="list" style={{ marginInline: -20 }}>{found.data.matches.map((s) => <li key={s.id}><div className="grow"><strong>{s.name}</strong><p className="meta num">{s.student_profile?.student_number}</p></div><Button small busy={enrolling} onClick={async () => { if ((await enroll({ id, body: { student_id: s.id } })).ok) { setSearch(''); query.reload() } }}>{t('تسجيل', 'Enrol')}</Button></li>)}</ul> : <Empty title={t('لا نتائج', 'No matches')} />)}
        </Panel>
      </div>
      {removing && <Confirm title={t('سحب الطالب من الشعبة؟', 'Withdraw this student?')} text={removing.student.name} action={t('سحب', 'Withdraw')} busy={withdrawing} onClose={() => setRemoving(null)} onConfirm={async () => { await withdraw({ id: removing.id }); setRemoving(null); query.reload() }} />}
    </>
  )
}
