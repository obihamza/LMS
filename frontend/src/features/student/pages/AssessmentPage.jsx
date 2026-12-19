import { Quiz } from '../../exams/components/Quiz.jsx'
import { apiBase } from '../../../services/api.js'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { SubmitForm } from '../../assignments/components/SubmitForm.jsx'
import { Button, Confirm, Load, Note, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType, taskState } from '../../../utils/labels.js'

function Review({ questions }) {
  const { t, num, of } = useI18n()
  return (
    <Panel title={t('مراجعة الإجابات', 'Answer review')} flush>
      {questions.map((q, index) => (
        <div key={q.id} className="question">
          <div className="row between"><strong>{num(index + 1)}. {q.body}</strong><span className="num muted">{of(q.score ?? 0, q.points)}</span></div>
          {q.type === 'short'
            ? <><p className="prose">{q.answer || t('لم تُجب.', 'Not answered.')}</p><p className="prose muted">{t('الإجابة النموذجية', 'Model answer')}: {q.correct_answer}</p></>
            : q.options.map((o) => <div key={o} className={`option ${o === q.correct_answer ? 'right' : o === q.answer ? 'wrong' : ''}`} style={{ cursor: 'default' }}><span>{o}</span>{o === q.correct_answer && <small>{t('الصحيحة', 'Correct')}</small>}{o === q.answer && <small>{t('إجابتك', 'Your answer')}</small>}</div>)}
          {q.explanation && <p className="muted small">{q.explanation}</p>}
        </div>
      ))}
    </Panel>
  )
}

export function AssessmentPage() {
  const { id } = useParams()
  const { courseLabel, t, name, num, dateTime, pct, of } = useI18n()
  const query = useQuery(assessmentsApi, 'detail', id)
  const [start, starting] = useAction(assessmentsApi, 'start')
  const [asking, setAsking] = useState(false)
  return (
    <Load query={query}>
      {(data) => {
        const a = data.assessment
        const work = data.window
        const written = Boolean(work)
        const past = new Date(a.due_at) < new Date()
        const early = a.opens_at && new Date(a.opens_at) > new Date()
        const left = a.max_attempts - data.attempts.length
        const canSend = written ? work.open : !early && left > 0 && !past
        const last = data.attempts.at(-1)
        const returned = last?.status === 'returned' ? last : null
        const result = data.attempts.findLast((x) => x.published_at)
        const d = data.distribution
        if (data.running) return <><PageHead title={courseLabel(a.title)} text={name(a.section.course)} /><Quiz key={data.running.id} assessment={a} running={data.running} serverTime={data.server_time} onDone={query.reload} /></>
        return (
          <>
            <p className="small"><Link to={`/app/sections/${a.section_id}/work`}>{name(a.section.course)}</Link></p>
            <PageHead title={courseLabel(a.title)} text={assessmentType(t)[a.type]} />
            <div className="grid cols-main">
              <div className="stack">
                {returned && (
                  <Panel title={t('أعاده المدرّس للتعديل', 'Sent back for changes')} className="returned">
                    <p className="prose">{returned.feedback}</p>
                    <p className="small muted">{work.open ? t(`سلّم النسخة المعدلة قبل ${dateTime(work.deadline)}. لا تُحتسب محاولة جديدة.`, `Hand in the revised version before ${dateTime(work.deadline)}. It does not use another attempt.`) : t('انتهت مهلة التعديل. راسل المدرّس إن كان لديك عذر.', 'The time to revise has ended. Message your instructor if you have a reason.')}</p>
                  </Panel>
                )}
                {result && (
                  <Panel title={t('النتيجة', 'Result')}>
                    <div className="stack">
                      <p style={{ fontSize: 30, fontWeight: 600 }} className="num">{num(result.score)} <span className="muted" style={{ fontSize: 18 }}>{t('من', 'of')} {num(a.max_score)}</span></p>
                      {result.is_late && a.late_penalty > 0 && <Note tone="warn">{t(`سُلم متأخراً. سياسة المساق خصم ${num(a.late_penalty)}% يطبقه المدرّس عند التصحيح.`, `Handed in late. The course policy is a ${a.late_penalty}% deduction, applied by the instructor when grading.`)}</Note>}
                      {a.rubric && result.rubric_scores && <Table rowKey="name" columns={[{ key: 'name', label: t('المعيار', 'Criterion') }, { key: 'score', label: t('العلامة', 'Score'), num: true, render: (r) => of(r.score, r.max) }]} rows={a.rubric.map((r, i) => ({ ...r, score: result.rubric_scores[i] }))} />}
                      {result.feedback && <div><h3>{t('ملاحظات المدرّس', 'Instructor feedback')}</h3><p className="prose">{result.feedback}</p></div>}
                      {d && <p className="muted small">{t(`في شعبتك (عدد المقارنين: ${num(d.count)}): المتوسط ${pct(d.mean)}، الوسيط ${pct(d.median)}، المدى ${pct(d.low)} إلى ${pct(d.high)}.`, `Your section (${d.count} other students): mean ${d.mean}%, median ${d.median}%, range ${d.low}% to ${d.high}%.`)}</p>}
                    </div>
                  </Panel>
                )}
                {a.instructions && <Panel title={t('المطلوب', 'Instructions')}><p className="prose">{a.instructions}</p></Panel>}
                {data.review && <Review questions={data.review} />}
                {result && a.online && !data.review && !past && <Note>{t('تظهر الإجابات الصحيحة بعد انتهاء الموعد النهائي.', 'Correct answers appear after the deadline.')}</Note>}
                {written && canSend && <SubmitForm key={data.attempts.length} assessment={a} draft={data.draft} returned={returned} window={work} onDone={query.reload} />}
                {written && !canSend && data.draft?.body && <Panel title={t('مسودة لم تُسلّم', 'Draft that was not handed in')}><p className="prose">{data.draft.body}</p></Panel>}
                {a.online && canSend && (
                  <Panel title={t('بدء الحل', 'Take the quiz')}>
                    <p style={{ marginBottom: 16 }}>{t(`${num(a.questions_count)} أسئلة`, `${a.questions_count} questions`)}{a.duration_minutes && t(`، والمدة ${num(a.duration_minutes)} دقيقة تبدأ عند الضغط ولا تتوقف.`, `, ${a.duration_minutes} minutes. The timer starts when you do and does not pause.`)}</p>
                    <Button variant="primary" onClick={() => setAsking(true)}>{data.attempts.length ? t('محاولة جديدة', 'New attempt') : t('ابدأ', 'Start')}</Button>
                  </Panel>
                )}
                {a.type === 'exam' && !a.online && !past && <Note>{t('امتحان حضوري. أحضر بطاقتك الجامعية واحضر قبل الموعد.', 'In-person exam. Bring your student card and arrive early.')}</Note>}
                {early && <Note>{t('يُفتح في', 'Opens')} {dateTime(a.opens_at)}</Note>}
                {past && !canSend && !data.attempts.length && (written || a.online) && <Note tone="warn">{t('انتهى موعد التسليم ولم تسلّم. تواصل مع المدرّس إن كان لديك عذر.', 'The deadline passed without a submission. Contact your instructor if you have a reason.')}</Note>}
              </div>
              <div className="stack">
                <Panel title={t('التفاصيل', 'Details')} flush>
                  <table className="table"><tbody>
                    <tr><th scope="row">{a.type === 'exam' ? t('الموعد', 'Date') : t('آخر موعد', 'Deadline')}</th><td>{dateTime(work?.deadline ?? a.due_at)}</td></tr>
                    {a.room && <tr><th scope="row">{t('القاعة', 'Room')}</th><td>{courseLabel(a.room)}</td></tr>}
                    {a.duration_minutes && <tr><th scope="row">{t('المدة', 'Duration')}</th><td>{t(`${num(a.duration_minutes)} دقيقة`, `${a.duration_minutes} min`)}</td></tr>}
                    <tr><th scope="row">{t('الوزن', 'Weight')}</th><td className="num">{num(a.weight)}%</td></tr>
                    {(written || a.online) && <tr><th scope="row">{t('المحاولات', 'Attempts')}</th><td className="num">{of(written ? work.used : data.attempts.length, a.max_attempts)}</td></tr>}
                    {written && <tr><th scope="row">{t('التسليم المتأخر', 'Late work')}</th><td>{a.allow_late ? t(`مقبول بخصم ${num(a.late_penalty)}%`, `Accepted, ${a.late_penalty}% off`) : t('غير مقبول', 'Not accepted')}</td></tr>}
                  </tbody></table>
                </Panel>
                {a.rubric && <Panel title={t('معايير التصحيح', 'Grading criteria')} flush><ul className="list">{a.rubric.map((r) => <li key={r.name}><span className="grow">{r.name}</span><span className="num">{num(r.max)}</span></li>)}</ul></Panel>}
                {data.attempts.length > 0 && <Panel title={t('محاولاتك', 'Your attempts')} flush><ul className="list">{data.attempts.map((x) => <li key={x.id}><div className="grow"><strong>{t('محاولة', 'Attempt')} {num(x.attempt)}</strong><p className="meta">{dateTime(x.submitted_at)}{x.is_late && ` · ${t('متأخر', 'Late')}`}</p>{x.file_name && <a href={`${apiBase}/submissions/${x.id}/file`}>{x.file_name}</a>}{x.body && <details className="data"><summary>{t('نص الحل', 'Your answer')}</summary><p className="prose">{x.body}</p></details>}</div><Status value={taskState(t)[x.published_at ? 'graded' : x.status === 'returned' ? 'returned' : 'submitted']} /></li>)}</ul></Panel>}
              </div>
            </div>
            {asking && <Confirm title={t('بدء المحاولة؟', 'Start this attempt?')} text={t(`تُحتسب محاولة من أصل ${num(a.max_attempts)}.`, `This uses one of ${a.max_attempts} attempts.`)} tone="primary" action={t('ابدأ الآن', 'Start now')} busy={starting} onClose={() => setAsking(false)} onConfirm={async () => { const r = await start({ id: a.id }, { quiet: true }); setAsking(false); if (r.ok) query.reload() }} />}
          </>
        )
      }}
    </Load>
  )
}
