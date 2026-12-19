import { apiBase } from '../../../services/api.js'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Button, Check, Field, Load, Modal, Note, PageHead, Panel, Status } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { assistantApi } from '../../assistant/assistantSlice.js'
import { fromInput, toInput } from '../../../utils/dates.js'
import { useI18n } from '../../../utils/i18n.js'

const sum = (list) => list.reduce((total, x) => total + (Number(x) || 0), 0)

function GradeForm({ submission, next, phrases, reload }) {
  const { t, num, of } = useI18n()
  const navigate = useNavigate()
  const a = submission.assessment
  const rubric = a.rubric ?? []
  const written = submission.answers.filter((x) => x.question.type === 'short')
  const [parts, setParts] = useState(() => rubric.map((_, i) => submission.rubric_scores?.[i] ?? ''))
  const [answers, setAnswers] = useState(() => Object.fromEntries(submission.answers.map((x) => [x.id, x.score ?? ''])))
  const totalPoints = sum(submission.answers.map((x) => x.question.points))
  const [manual, setManual] = useState(submission.score ?? '')
  const [feedback, setFeedback] = useState(submission.feedback ?? '')
  const [publish, setPublish] = useState(true)
  const [errors, setErrors] = useState({})
  const [hint, setHint] = useState(null)
  const [grade, busy] = useAction(assessmentsApi, 'grade')
  const [suggest, suggesting] = useAction(assistantApi, 'suggestGrade')
  // Criteria or answer scores set the total. Without them the instructor types it.
  const score = rubric.length ? sum(parts) : submission.answers.length ? Math.round((sum(Object.values(answers)) / (totalPoints || 1)) * a.max_score * 100) / 100 : manual
  const complete = rubric.length ? parts.every((p) => p !== '') : written.every((x) => answers[x.id] !== '') && score !== ''

  const submit = async (event) => {
    event.preventDefault()
    const r = await grade({ id: submission.id, body: { score, feedback, publish, rubric_scores: rubric.length ? parts.map(Number) : null, answer_scores: submission.answers.length ? Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, Number(v) || 0])) : null } })
    if (!r.ok) setErrors(r.errors)
    else if (next) navigate(`/app/grading/${next}`)
    else reload()
  }
  const ask = async () => {
    const r = await suggest({ id: submission.id }, { quiet: false })
    if (r.ok) setHint(r.data)
  }
  const apply = () => {
    if (rubric.length) setParts(rubric.map((c, i) => Math.min(c.max, Math.max(0, Math.round(hint.output.scores[i] ?? 0)))))
    else setManual(Math.min(a.max_score, Math.max(0, Math.round(hint.output.scores[0] ?? 0))))
    if (!hint.demo) setFeedback(hint.output.feedback)
    setHint(null)
  }
  return (
    <form className="stack" onSubmit={submit}>
      {submission.is_late && a.late_penalty > 0 && <Note tone="warn">{t(`تسليم متأخر. الخصم المعلن ${num(a.late_penalty)}%، وهو لا يُطبق تلقائياً.`, `Late submission. The announced deduction is ${a.late_penalty}% and is not applied automatically.`)}</Note>}
      {rubric.map((c, i) => <div key={c.name} className="row between"><label htmlFor={`c${i}`}>{c.name}</label><span className="row"><input id={`c${i}`} className="input narrow num" type="number" min="0" max={c.max} step="0.5" required value={parts[i]} onChange={(e) => setParts((p) => p.map((x, n) => (n === i ? e.target.value : x)))} /><span className="muted num">{t('من', 'of')} {num(c.max)}</span></span></div>)}
      {submission.answers.map((x) => x.question.type === 'short' && <div key={x.id} className="row between"><label htmlFor={`a${x.id}`}>{t('السؤال', 'Question')} {num(x.question.position)}</label><span className="row"><input id={`a${x.id}`} className="input narrow num" type="number" min="0" max={x.question.points} step="0.5" required value={answers[x.id]} onChange={(e) => setAnswers((v) => ({ ...v, [x.id]: e.target.value }))} /><span className="muted num">{t('من', 'of')} {num(x.question.points)}</span></span></div>)}
      {!rubric.length && !submission.answers.length && <Field label={t('العلامة', 'Score')} type="number" min="0" max={a.max_score} step="0.5" required error={errors.score} value={manual} onChange={(e) => setManual(e.target.value)} />}
      <div className="row between" style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}><strong>{t('المجموع', 'Total')}</strong><strong className="num" style={{ fontSize: 24 }}>{of(Number(score) || 0, a.max_score)}</strong></div>
      {errors.score && <p className="field-error">{errors.score}</p>}
      {submission.body && (
        <div className="note" style={{ display: 'block' }}>
          <div className="row between"><strong>{t('مساعدة التصحيح', 'Grading help')}</strong><Button small busy={suggesting} onClick={ask}>{suggesting ? t('جار القراءة', 'Reading') : t('اقتراح علامات', 'Suggest scores')}</Button></div>
          {hint && <div className="stack" style={{ gap: 8, marginTop: 10 }}><ul>{(rubric.length ? rubric : [{ name: t('العلامة', 'Score'), max: a.max_score }]).map((c, i) => <li key={c.name}>{c.name}: <strong className="num">{of(hint.output.scores[i], c.max)}</strong></li>)}</ul><p className="prose">{hint.output.feedback}</p><div><Button small onClick={apply}>{t('انقلها إلى النموذج', 'Copy to the form')}</Button></div></div>}
          <p className="muted small" style={{ marginTop: 8 }}>{t('الاقتراح للاستئناس. لا تُحفظ أي علامة إلا عندما تحفظها أنت.', 'Suggestions are advisory. No grade is saved until you save it.')}</p>
        </div>
      )}
      <Field label={t('ملاحظات للطالب', 'Feedback')} as="textarea" maxLength={5000} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
      {phrases.length > 0 && <div className="phrases"><span className="field-label">{t('ملاحظات كتبتها على هذا العمل', 'Notes you used on this work')}</span>{phrases.map((p) => <button key={p} type="button" disabled={feedback.includes(p)} onClick={() => setFeedback((f) => [f.trim(), p].filter(Boolean).join('\n'))}>{p}</button>)}</div>}
      <Check label={t('نشر العلامة للطالب الآن', 'Publish to the student now')} checked={publish} onChange={(e) => setPublish(e.target.checked)} />
      <Button variant="primary" type="submit" busy={busy} disabled={!complete}>{next ? t('حفظ والانتقال إلى التالي', 'Save and go to next') : t('حفظ العلامة', 'Save grade')}</Button>
    </form>
  )
}

function ReturnForm({ submission, onClose, onDone }) {
  const { t } = useI18n()
  const [feedback, setFeedback] = useState(submission.feedback ?? '')
  const [until, setUntil] = useState(() => toInput(new Date(Math.max(new Date().setHours(23, 59, 0, 0) + 3 * 86400000, new Date(submission.assessment.due_at)))))
  const [errors, setErrors] = useState({})
  const [sendBack, busy] = useAction(assessmentsApi, 'sendBack')
  const submit = async (event) => {
    event.preventDefault()
    const result = await sendBack({ id: submission.id, body: { feedback, resubmit_by: fromInput(until) } })
    if (result.ok) onDone()
    else setErrors(result.errors)
  }
  return (
    <Modal title={t('إعادة العمل للتعديل', 'Send back for changes')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <Field label={t('ما المطلوب تعديله؟', 'What should change?')} as="textarea" rows={5} required minLength={5} maxLength={5000} error={errors.feedback} value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        <Field label={t('آخر موعد للنسخة المعدلة', 'Deadline for the new version')} hint={t('لا يسبق الموعد الأصلي، ولا تُحتسب على الطالب محاولة.', 'Not before the original deadline. It does not use up an attempt.')} type="datetime-local" required error={errors.resubmit_by} value={until} onChange={(e) => setUntil(e.target.value)} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('إعادة للطالب', 'Send back')}</Button></div>
      </form>
    </Modal>
  )
}

export function GradeSubmissionPage() {
  const [returning, setReturning] = useState(false)
  const { id } = useParams()
  const { courseLabel, t, num, dateTime, of } = useI18n()
  const query = useQuery(assessmentsApi, 'submission', id)
  return (
    <Load query={query}>
      {({ submission: s, next, previous, newer, left, phrases, next_is_other_work: otherWork, can_return: canReturn }) => (
        <>
          <p className="small"><Link to={`/app/assessments/${s.assessment_id}/submissions`}>{courseLabel(s.assessment.title)}</Link></p>
          <PageHead title={s.student.name} text={[`${t('محاولة', 'Attempt')} ${num(s.attempt)}`, dateTime(s.submitted_at), left > 0 && t(`بقي لهذا العمل: ${num(left)}`, `${left} left for this work`)].filter(Boolean).join(' · ')}>{s.is_late && <Status value={[t('متأخر', 'Late'), 'warn']} />}{canReturn && <Button onClick={() => setReturning(true)}>{t('إعادة للتعديل', 'Send back')}</Button>}<Button to={`/app/sections/${s.assessment.section_id}/students/${s.student_id}`}>{t('سجل الطالب', 'Student record')}</Button>{next && <Button to={`/app/grading/${next}`}>{otherWork ? t('عمل آخر ينتظر', 'Next assessment') : t('التالي دون حفظ', 'Skip to next')}</Button>}</PageHead>
          <div className="grading">
            <div className="stack">
              {newer && <Note tone="warn">{t('سلّم الطالب نسخة أحدث.', 'The student handed in a newer version.')} <Link to={`/app/grading/${newer}`}>{t('افتح النسخة الأخيرة', 'Open the latest version')}</Link></Note>}
              {s.status === 'returned' && !newer && <Note>{t(`أُعيد للتعديل، والمهلة حتى ${dateTime(s.resubmit_by)}. يمكنك تصحيح هذه النسخة إن لم تصل غيرها.`, `Sent back, with time until ${dateTime(s.resubmit_by)}. You can still grade this version if no other arrives.`)}</Note>}
              {previous && <Panel title={t('ملاحظتك على النسخة السابقة', 'Your note on the previous version')} action={<Link to={`/app/grading/${previous.id}`}>{t('افتحها', 'Open it')}</Link>}><p className="prose">{previous.feedback}</p></Panel>}
              {s.body && <Panel title={t('الحل', 'Answer')}><p className="prose">{s.body}</p></Panel>}
              {s.file_name && <Panel><div className="row between"><strong>{s.file_name}</strong><Button href={`${apiBase}/submissions/${s.id}/file`}>{t('تنزيل', 'Download')}</Button></div></Panel>}
              {s.answers.length > 0 && <Panel title={t('الإجابات', 'Answers')} flush>{s.answers.map((x) => <div key={x.id} className="question"><div className="row between"><strong>{num(x.question.position)}. {x.question.body}</strong><span className="num muted">{of(x.score, x.question.points)}</span></div><p className="prose">{x.answer || <span className="muted">{t('دون إجابة', 'No answer')}</span>}</p><p className="muted small prose">{x.question.type === 'short' ? t('الإجابة النموذجية', 'Model answer') : t('الإجابة الصحيحة', 'Correct answer')}: {x.question.correct_answer}</p></div>)}</Panel>}
              {!s.body && !s.file_name && !s.answers.length && <Panel><p className="muted">{t('امتحان ورقي، لا يوجد محتوى رقمي.', 'Paper exam with no digital content.')}</p></Panel>}
              {s.assessment.instructions && <Panel title={t('المطلوب في العمل', 'Task instructions')}><p className="prose">{s.assessment.instructions}</p></Panel>}
            </div>
            {!newer && <aside><Panel title={t('التصحيح', 'Grade')}><GradeForm key={`${s.id}-${s.graded_at}`} submission={s} next={next} phrases={phrases} reload={query.reload} /></Panel></aside>}
          </div>
          {returning && <ReturnForm submission={s} onClose={() => setReturning(false)} onDone={() => { setReturning(false); query.reload() }} />}
        </>
      )}
    </Load>
  )
}
