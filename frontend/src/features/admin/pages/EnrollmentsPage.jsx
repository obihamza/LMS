import { UserPlus } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Button, Confirm, Empty, Load, Modal, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { useDebounced } from '../../../hooks/useDebounced.js'

function EnrolStudent({ id, onClose, onEnrolled }) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const settled = useDebounced(search.trim())
  const found = useQuery(adminApi, 'enrollments', settled.length > 1 ? { id, search: settled } : false)
  const [enroll, enrolling] = useAction(adminApi, 'enroll')

  async function addStudent(student) {
    const result = await enroll({ id, body: { student_id: student.id } })
    if (result.ok) onEnrolled()
  }

  return (
    <Modal title={t('تسجيل طالب', 'Enrol a student')} onClose={onClose}>
      <input className="input" type="search" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }} aria-label={t('بحث عن طالب', 'Find a student')} placeholder={t('الاسم أو الرقم الجامعي', 'Name or student number')} value={search} onChange={(e) => setSearch(e.target.value)} />
      <p className="muted small" style={{ marginBlock: 8 }}>{t('تُطبق شروط السعة والمتطلب السابق.', 'Capacity and prerequisite rules apply.')}</p>
      {settled.length > 1 && settled === search.trim() && (
        <Load query={found}>
          {({ matches }) => matches.length ? (
            <ul className="list">
              {matches.map((s) => (
                <li key={s.id}>
                  <div className="grow"><strong>{s.name}</strong><p className="meta num">{s.student_profile?.student_number}</p></div>
                  <Button small busy={enrolling} onClick={() => addStudent(s)}>{t('تسجيل', 'Enrol')}</Button>
                </li>
              ))}
            </ul>
          ) : <Empty title={t('لا نتائج', 'No matches')} />}
        </Load>
      )}
    </Modal>
  )
}

export function EnrollmentsPage() {
  const { id } = useParams()
  const { t, num } = useI18n()
  const query = useQuery(adminApi, 'enrollments', { id })
  const [withdraw, withdrawing] = useAction(adminApi, 'withdraw')
  const [removing, setRemoving] = useState(null)
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const states = {
    enrolled: [t('مسجل', 'Enrolled'), 'ok'],
    completed: [t('أكمل المساق', 'Completed'), 'info'],
    withdrawn: [t('منسحب', 'Withdrawn'), 'idle'],
  }
  const term = search.trim().toLowerCase()
  const rows = query.data?.enrollments.filter((e) =>
    (!status || e.status === status) &&
    (!term || e.student.name.toLowerCase().includes(term) || String(e.student.student_profile?.student_number ?? '').includes(term))
  )

  return (
    <>
      <p className="small"><Link to="/app/sections">{t('الشعب والتسجيل', 'Sections and enrolment')}</Link></p>
      <PageHead title={t('طلبة الشعبة', 'Section students')}>
        <Button variant="primary" onClick={() => setAdding(true)}><UserPlus size={20} aria-hidden />{t('تسجيل طالب', 'Enrol a student')}</Button>
      </PageHead>
      <Load query={query}>
        {() => (
          <Panel title={t(`السجل (${num(rows.length)})`, `Records (${rows.length})`)} className="section-roster" flush>
            <div className="filters">
              <input className="input grow" type="search" aria-label={t('بحث في السجل', 'Search records')} placeholder={t('ابحث بالاسم أو الرقم الجامعي', 'Search by name or student number')} value={search} onChange={(e) => setSearch(e.target.value)} />
              <select className="input" aria-label={t('الحالة', 'Status')} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{t('كل الحالات', 'All statuses')}</option>
                {Object.entries(states).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            <Table key={term + ':' + status} rows={rows} empty={term || status ? t('لا نتائج', 'No matches') : t('لا طلبة بعد', 'No students yet')} columns={[
              { key: 'name', label: t('الطالب', 'Student'), render: (e) => <Link to={`/app/students/${e.student.id}`}>{e.student.name}</Link> },
              { key: 'number', label: t('الرقم الجامعي', 'Student number'), num: true, render: (e) => e.student.student_profile?.student_number ?? '—' },
              { key: 'status', label: t('الحالة', 'Status'), render: (e) => <Status value={states[e.status]} /> },
              { key: 'final', label: t('العلامة النهائية', 'Final grade'), num: true, render: (e) => num(e.final_score) },
              { key: 'act', label: '', render: (e) => e.status === 'enrolled' && <Button small variant="danger" onClick={() => setRemoving(e)}>{t('سحب', 'Withdraw')}</Button> },
            ]} />
          </Panel>
        )}
      </Load>
      {adding && <EnrolStudent id={id} onClose={() => setAdding(false)} onEnrolled={() => { setAdding(false); setSearch(''); setStatus(''); query.reload() }} />}
      {removing && <Confirm title={t('سحب الطالب من الشعبة؟', 'Withdraw this student?')} text={removing.student.name} action={t('سحب', 'Withdraw')} busy={withdrawing} onClose={() => setRemoving(null)} onConfirm={async () => { if ((await withdraw({ id: removing.id })).ok) { setRemoving(null); query.reload() } }} />}
    </>
  )
}
