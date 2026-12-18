import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Avatar, Button, Confirm, Field, Load, Note, PageHead, Panel, Stats, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { userStatus } from '../../../utils/labels.js'
import { auditAction } from '../utils/auditLabels.js'

function EnrollForm({ student, taken, onDone }) {
  const { t, name, num } = useI18n()
  const query = useQuery(adminApi, 'sections')
  const [section, setSection] = useState('')
  const [enroll, busy] = useAction(adminApi, 'enroll')
  const open = (query.data?.sections ?? []).filter((s) => s.status === 'open' && !taken.includes(s.course_id))
  const submit = async (e) => {
    e.preventDefault()
    if ((await enroll({ id: section, body: { student_id: student.id } })).ok) {
      setSection('')
      onDone()
    }
  }
  return (
    <Panel title={t('تسجيل في شعبة', 'Enrol in a section')}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('الشعبة', 'Section')} required value={section} onChange={(e) => setSection(e.target.value)} hint={t('تُطبق شروط السعة والمتطلب السابق.', 'Capacity and prerequisite rules apply.')}>
          <option value="">{t('اختر الشعبة', 'Choose a section')}</option>
          {open.map((s) => <option key={s.id} value={s.id}>{s.course.code} {name(s.course)} · {t('شعبة', 'Section')} {num(s.number)}</option>)}
        </Field>
        <div><Button variant="primary" type="submit" busy={busy} disabled={!section}>{t('تسجيل', 'Enrol')}</Button></div>
      </form>
    </Panel>
  )
}

/** A student's registration file, so a question at the desk is answered from one page. */
export function StudentFilePage() {
  const { id } = useParams()
  const { t, name, num, fullDate, ago } = useI18n()
  const query = useQuery(adminApi, 'student', id)
  const [withdraw, busy] = useAction(adminApi, 'withdraw')
  const [removing, setRemoving] = useState(null)
  return (
    <Load query={query}>
      {({ student, term, courses, transcript, history }) => {
        const current = courses.filter((c) => c.status === 'enrolled')
        return (
          <>
            <p className="small"><Link to="/app/sections">{t('الشعب والتسجيل', 'Sections and enrolment')}</Link></p>
            <div className="record-head">
              <Avatar name={student.name} photo={student.photo} large />
              <PageHead title={student.name} text={[student.student_number, name(student.department)].filter(Boolean).join(' · ')}><Button variant="primary" to={`/app/messages/${student.id}`}>{t('راسل', 'Message')}</Button></PageHead>
            </div>
            <div className="stack">
              {student.is_deleted && <Note tone="warn">{t('هذا الحساب محذوف. سجله الأكاديمي محفوظ.', 'This account is deleted. Its academic record is kept.')}</Note>}
              {student.status !== 'active' && <Note tone="warn">{t('حالة الحساب:', 'Account status:')} {userStatus(t)[student.status][0]}</Note>}
              <Stats items={[
                { label: t('المعدل التراكمي', 'Cumulative GPA'), value: num(transcript.gpa), note: t('من 4', 'out of 4') }, { label: t('الساعات المجتازة', 'Credits passed'), value: num(transcript.passed_hours), note: transcript.degree_hours && t(`من ${num(transcript.degree_hours)} للتخرج`, `of ${transcript.degree_hours} to graduate`) },
                { label: t('ساعات هذا الفصل', 'Credits this term'), value: num(current.reduce((sum, c) => sum + c.course.credit_hours, 0)) }, { label: t('السنة الدراسية', 'Year'), value: num(student.level) },
              ]} />
              <div className="grid cols-main">
                <Panel title={term ? name(term) : t('التسجيل', 'Enrolment')} flush>
                  <Table rows={courses} empty={t('غير مسجل في أي مساق', 'Not enrolled in any course')} columns={[
                    { key: 'course', label: t('المساق', 'Course'), render: (c) => <><Link to={`/app/sections/${c.section_id}`}>{name(c.course)}</Link><br /><span className="muted small">{c.course.code} · {t('شعبة', 'Section')} {num(c.number)}{!c.term.is_current && <> · {name(c.term)}</>}</span></> },
                    { key: 'instructor', label: t('المدرّس', 'Instructor') }, { key: 'hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.course.credit_hours) },
                    { key: 'status', label: t('الحالة', 'Status'), render: (c) => <Status value={c.status === 'enrolled' ? [t('مسجل', 'Enrolled'), 'ok'] : [t('منسحب', 'Withdrawn'), 'idle']} /> },
                    { key: 'act', label: '', render: (c) => c.status === 'enrolled' && <Button small variant="danger" onClick={() => setRemoving(c)}>{t('سحب', 'Withdraw')}</Button> },
                  ]} />
                </Panel>
                <div className="stack">
                  {student.status === 'active' && !student.is_deleted && <EnrollForm student={student} taken={current.map((c) => c.course.id)} onDone={query.reload} />}
                  <Panel title={t('بيانات الحساب', 'Account')}><p className="file-line"><bdi>{student.email}</bdi></p>{student.phone && <p className="file-line num"><bdi>{student.phone}</bdi></p>}<p className="muted small">{t('أُنشئ الحساب', 'Created')} {fullDate(student.created_at)}</p></Panel>
                </div>
              </div>
              {transcript.terms.toReversed().map((row) => (
                <Panel key={row.term.id} title={name(row.term)} action={<span>{t('معدل الفصل', 'Term GPA')} <strong className="num">{num(row.gpa)}</strong></span>} flush>
                  <Table caption={name(row.term)} rows={row.courses} columns={[
                    { key: 'name', label: t('المساق', 'Course'), render: (c) => <>{name(c)} <span className="code">{c.code}</span></> }, { key: 'credit_hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.credit_hours) },
                    { key: 'score', label: t('العلامة', 'Score'), num: true, render: (c) => num(c.score) }, { key: 'letter', label: t('الرمز الحرفي', 'Letter'), render: (c) => <bdi dir="ltr">{c.letter}</bdi> },
                  ]} />
                </Panel>
              ))}
              {history?.length > 0 && <Panel title={t('آخر التغييرات', 'Recent changes')} flush><ul className="list">{history.map((h) => <li key={h.id}><div className="grow"><strong>{auditAction(t, h.action)}</strong><p className="meta">{h.actor?.name ?? t('النظام', 'System')}</p></div><span className="meta">{ago(h.created_at)}</span></li>)}</ul></Panel>}
            </div>
            {removing && <Confirm title={t('سحب الطالب من المساق؟', 'Withdraw from this course?')} text={t(`${student.name}، ${name(removing.course)}. يبقى سجله محفوظاً.`, `${student.name}, ${name(removing.course)}. The record is kept.`)} action={t('سحب', 'Withdraw')} busy={busy} onClose={() => setRemoving(null)} onConfirm={async () => { await withdraw({ id: removing.id }); setRemoving(null); query.reload() }} />}
          </>
        )
      }}
    </Load>
  )
}
