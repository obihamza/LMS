import { useState } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { AssessmentForm } from '../../assignments/components/AssessmentForm.jsx'
import { QuestionEditor } from '../../exams/components/QuestionEditor.jsx'
import { Button, Confirm, Empty, Load, Note, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { problemIn, toPayload, withKeys } from '../../exams/utils/questions.js'
import { assessmentType, courseStatus } from '../../../utils/labels.js'

function Questions({ data, reload }) {
  const { t, num } = useI18n()
  const [questions, setQuestions] = useState(() => withKeys(data.questions))
  const [checked, setChecked] = useState(false)
  const [save, busy] = useAction(assessmentsApi, 'questions')
  const submit = async () => {
    setChecked(true)
    if (questions.some((q) => problemIn(q, t))) return
    if ((await save({ id: data.assessment.id, body: { questions: toPayload(questions) } })).ok) reload()
  }
  return (
    <div className="stack">
      {data.locked && <Note>{t('بدأ الطلبة الحل، لذلك لا يمكن تغيير الأسئلة.', 'Students have started, so questions can no longer change.')}</Note>}
      <Panel title={t(`الأسئلة (${num(questions.length)})`, `Questions (${questions.length})`)} action={!data.locked && <Link to={`/app/question-generator?section=${data.assessment.section_id}`}>{t('مولّد الأسئلة', 'Question generator')}</Link>} flush>
        {questions.length === 0 && <Empty title={t('لا أسئلة بعد', 'No questions yet')} text={t('أضف سؤالاً أو استخدم مولّد الأسئلة.', 'Add one or use the question generator.')} />}
        <QuestionEditor questions={questions} onChange={setQuestions} locked={data.locked} showProblems={checked} />
      </Panel>
      {!data.locked && <div><Button variant="primary" busy={busy} onClick={submit}>{t('حفظ الأسئلة', 'Save questions')}</Button></div>}
    </div>
  )
}

function PaperMarks({ data, reload }) {
  const { t, num } = useI18n()
  const { assessment, students } = data
  const [marks, setMarks] = useState(() => Object.fromEntries(students.map((s) => [s.id, s.submission?.score ?? ''])))
  const [save, busy] = useAction(assessmentsApi, 'marks')
  return (
    <Panel title={t('إدخال علامات الامتحان الورقي', 'Enter paper exam marks')} flush>
      <form onSubmit={async (e) => { e.preventDefault(); if ((await save({ id: assessment.id, body: { marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, v === '' ? null : v])) } })).ok) reload() }}>
        <ul className="list">{students.map((s) => <li key={s.id}><div className="grow"><strong>{s.name}</strong><p className="meta num">{s.student_number}</p></div><input className="input narrow num" type="number" min="0" max={assessment.max_score} step="0.5" aria-label={t(`علامة ${s.name}`, `Mark for ${s.name}`)} value={marks[s.id]} onChange={(e) => setMarks((m) => ({ ...m, [s.id]: e.target.value }))} /><span className="muted num">{t('من', 'of')} {num(assessment.max_score)}</span></li>)}</ul>
        <div className="panel-body"><Button variant="primary" type="submit" busy={busy}>{t('حفظ العلامات', 'Save marks')}</Button></div>
      </form>
    </Panel>
  )
}

function Submissions({ id }) {
  const { t, num, dateTime, of } = useI18n()
  const query = useQuery(assessmentsApi, 'submissions', id)
  const [publish, busy] = useAction(assessmentsApi, 'publishGrades')
  const [asking, setAsking] = useState(false)
  return (
    <Load query={query}>
      {(data) => {
        const paper = data.assessment.type === 'exam' && !data.assessment.online
        const ready = data.students.filter((s) => s.submission?.status === 'graded' && !s.submission.published_at).length
        const state = (s) => (!s ? [t('لم يُسلم', 'Not submitted'), 'idle'] : s.status === 'in_progress' ? [t('قيد الحل', 'In progress'), 'info'] : s.status === 'returned' ? [t('أُعيد للتعديل', 'Sent back'), 'info'] : s.status === 'submitted' ? [t('ينتظر التصحيح', 'To grade'), 'warn'] : s.published_at ? [t('منشورة', 'Published'), 'ok'] : [t('صُحح ولم يُنشر', 'Graded, unpublished'), 'info'])
        return (
          <div className="stack">
            {ready > 0 && <Note tone="warn"><div className="row between"><span>{t(`${num(ready)} علامة جاهزة ولم تُنشر للطلبة.`, `${ready} grades are ready but not published.`)}</span><Button small onClick={() => setAsking(true)}>{t('نشر العلامات', 'Publish grades')}</Button></div></Note>}
            {paper && <PaperMarks key={data.students.map((s) => s.submission?.score).join()} data={data} reload={query.reload} />}
            {!paper && <Panel flush><Table rows={data.students} empty={t('لا طلبة في الشعبة', 'No students in this section')} columns={[
              { key: 'name', label: t('الطالب', 'Student'), render: (s) => <><strong>{s.name}</strong><br /><span className="muted small num">{s.student_number}</span></> }, { key: 'at', label: t('التسليم', 'Submitted'), render: (s) => s.submission?.submitted_at && <>{dateTime(s.submission.submitted_at)}{s.submission.is_late && <> · <Status value={[t('متأخر', 'Late'), 'warn']} /></>}</> },
              { key: 'state', label: t('الحالة', 'Status'), render: (s) => <><Status value={state(s.submission)} />{s.submission?.resubmit_by && <p className="muted small">{t('حتى', 'Until')} {dateTime(s.submission.resubmit_by)}</p>}</> }, { key: 'score', label: t('العلامة', 'Score'), num: true, render: (s) => (s.submission?.score === null || !s.submission ? '—' : of(s.submission.score, data.assessment.max_score)) },
              { key: 'go', label: '', render: (s) => s.submission && s.submission.status !== 'in_progress' && <Button small to={`/app/grading/${s.submission.id}`}>{s.submission.status === 'submitted' ? t('صحّح', 'Grade') : t('عرض', 'Open')}</Button> },
            ]} /></Panel>}
            {asking && <Confirm title={t('نشر العلامات؟', 'Publish grades?')} text={t('يرى كل طالب علامته وملاحظاتك ويصله إشعار.', 'Each student sees their grade and feedback and is notified.')} action={t('نشر', 'Publish')} busy={busy} onClose={() => setAsking(false)} onConfirm={async () => { await publish({ id }); setAsking(false); query.reload() }} />}
          </div>
        )
      }}
    </Load>
  )
}

export function AssessmentPage() {
  const { id, tab = 'settings' } = useParams()
  const { courseLabel, t, name } = useI18n()
  const navigate = useNavigate()
  const query = useQuery(assessmentsApi, 'detail', id)
  const [update, busy] = useAction(assessmentsApi, 'update')
  const [remove, removing] = useAction(assessmentsApi, 'remove')
  const [asking, setAsking] = useState(false)
  return (
    <Load query={query}>
      {(data) => {
        const a = data.assessment
        const tabs = { settings: t('الإعدادات', 'Settings'), ...(['quiz', 'exam'].includes(a.type) && { questions: t('الأسئلة', 'Questions') }), submissions: t('التسليمات والعلامات', 'Submissions and grades') }
        const setStatus = async (status) => { if ((await update({ id, body: { ...a, status } })).ok) query.reload() }
        return (
          <>
            <p className="small"><Link to={`/app/sections/${a.section_id}/work`}>{name(a.section.course)}</Link></p>
            <PageHead title={courseLabel(a.title)} text={assessmentType(t)[a.type]}>
              <Status value={courseStatus(t)[a.status]} />
              {a.status === 'draft' ? <Button variant="primary" busy={busy} onClick={() => setStatus('published')}>{t('نشر للطلبة', 'Publish')}</Button> : !data.locked && <Button busy={busy} onClick={() => setStatus('draft')}>{t('إرجاع إلى مسودة', 'Return to draft')}</Button>}
              {!data.locked && <Button variant="danger" onClick={() => setAsking(true)}>{t('حذف', 'Delete')}</Button>}
            </PageHead>
            <nav className="tabs">{Object.entries(tabs).map(([key, label]) => <NavLink key={key} to={`/app/assessments/${id}/${key}`} className={key === tab ? 'active' : ''}>{label}</NavLink>)}</nav>
            {tab === 'settings' && <Panel><AssessmentForm key={`${a.id}-${a.status}`} assessment={a} busy={busy} onSubmit={async (body) => { const r = await update({ id, body: { ...body, status: a.status } }); if (!r.ok) return r.errors; query.reload(); return null }} /></Panel>}
            {tab === 'questions' && <Questions key={data.questions.map((q) => q.id).join()} data={data} reload={query.reload} />}
            {tab === 'submissions' && <Submissions id={id} />}
            {asking && <Confirm title={t('حذف هذا العمل؟', 'Delete this assessment?')} text={courseLabel(a.title)} action={t('حذف', 'Delete')} busy={removing} onClose={() => setAsking(false)} onConfirm={async () => { const r = await remove({ id }); setAsking(false); if (r.ok) navigate(`/app/sections/${a.section_id}/work`) }} />}
          </>
        )
      }}
    </Load>
  )
}
