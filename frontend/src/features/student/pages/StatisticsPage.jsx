import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Bars, Columns, Lines, Split } from '../../../components/ui/charts.jsx'
import { RiskNote } from '../components/RiskNote.jsx'
import { Button, Empty, Field, Load, Meter, Note, PageHead, Panel, Stats, Status, Table } from '../../../components/ui/ui.jsx'
import { assistantApi } from '../../assistant/assistantSlice.js'
import { studentApi } from '../studentSlice.js'
import { bandFor, neededAverage, projectedGpa, standing } from '../../../utils/grades.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

/** Where the student stands against the middle half of each class. No ranks and no names. */
function Position({ courses }) {
  const { t, name, pct, num } = useI18n()
  const rows = courses.filter((c) => c.grade !== null && c.class)
  if (!rows.length) return <Empty title={t('تظهر المقارنة بعد نشر علامات كافية للشعبة', 'The comparison appears once enough grades are published')} />
  return (
    <>
      <div className="legend" style={{ marginBottom: 14 }}><span><i className="box" style={{ background: 'var(--chart-1)', borderRadius: '50%' }} />{t('أنت', 'You')}</span><span><i style={{ width: 2, height: 14, background: 'var(--ink-2)' }} />{t('وسيط الشعبة', 'Class median')}</span><span><i className="box" style={{ background: 'var(--chart-band)', width: 20 }} />{t('نصف الشعبة الأوسط', 'Middle half of the class')}</span></div>
      <ul className="position">
        {rows.map((c) => (
          <li key={c.section_id}>
            <span>{name(c.course)}</span>
            <div className="position-track" role="img" aria-label={t(`علامتك ${pct(c.grade)}، وسيط الشعبة ${pct(c.class.median)}`, `You ${c.grade}%, class median ${c.class.median}%`)} title={t(`أنت ${pct(c.grade)} · الوسيط ${pct(c.class.median)} · النصف الأوسط ${num(c.class.q1)} إلى ${num(c.class.q3)} · ${num(c.class.count)} طالباً`, `You ${c.grade}% · median ${c.class.median}% · middle half ${c.class.q1} to ${c.class.q3} · ${c.class.count} students`)}>
              <span className="position-range" style={{ insetInlineStart: `${c.class.q1}%`, width: `${c.class.q3 - c.class.q1}%` }} />
              <span className="position-median" style={{ insetInlineStart: `${c.class.median}%` }} />
              <span className="position-me" style={{ insetInlineStart: `${c.grade}%` }} />
            </div>
            <strong className="num">{pct(c.grade)}</strong>
          </li>
        ))}
      </ul>
      <details className="data"><summary>{t('عرض كجدول', 'View as table')}</summary><Table rowKey="section_id" rows={rows} columns={[{ key: 'c', label: t('المساق', 'Course'), render: (c) => name(c.course) }, { key: 'g', label: t('أنت', 'You'), num: true, render: (c) => pct(c.grade) }, { key: 'm', label: t('الوسيط', 'Median'), num: true, render: (c) => pct(c.class.median) }, { key: 'q', label: t('النصف الأوسط', 'Middle half'), num: true, render: (c) => `${num(c.class.q1)} – ${num(c.class.q3)}` }]} /></details>
    </>
  )
}

function WhatIf({ data }) {
  const { t, name, num, pct } = useI18n()
  const open = data.courses.filter((c) => c.assessments.length)
  const [scores, setScores] = useState(() => Object.fromEntries(open.map((c) => [c.section_id, Math.round(c.grade ?? 75)])))
  const [target, setTarget] = useState(80)
  const gpa = projectedGpa(data.transcript, open.map((c) => ({ scale: c.grade_scale, hours: c.course.credit_hours, score: Number(scores[c.section_id]) || 0 })))
  if (!open.length) return <Empty title={t('تحتاج مساقات في الفصل الحالي', 'You need courses this term')} />
  return (
    <div className="stack">
      <p className="muted">{t('غيّر العلامة المتوقعة لكل مساق لترى أثرها على معدلك. هذه حسابات لك وحدك ولا تُحفظ.', 'Change the expected grade in each course to see the effect on your GPA. This is for you only and is not saved.')}</p>
      <div className="row between"><span>{t('المعدل المتوقع', 'Projected GPA')}</span><strong className="num" style={{ fontSize: 28 }}>{gpa === null ? '—' : gpa.toFixed(2)}</strong></div>
      <div className="row"><label htmlFor="target">{t('الهدف في كل مساق', 'Target in each course')}</label><select id="target" className="input" style={{ width: 'auto' }} value={target} onChange={(e) => setTarget(Number(e.target.value))}>{[95, 90, 85, 80, 75, 70, 65, 60, 50].map((n) => <option key={n} value={n}>{`${num(n)}%`}</option>)}</select></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>{t('المساق', 'Course')}</th><th>{t('العلامة المتوقعة', 'Expected')}</th><th>{t('للوصول إلى الهدف', 'To reach the target')}</th></tr></thead>
          <tbody>{open.map((c) => {
            const state = standing(c.assessments)
            const need = neededAverage(state, target)
            return (
              <tr key={c.section_id}>
                <td>{name(c.course)}</td>
                <td><span className="row"><input className="input narrow num" type="number" min="0" max="100" aria-label={t(`العلامة المتوقعة في ${name(c.course)}`, `Expected grade in ${name(c.course)}`)} value={scores[c.section_id]} onChange={(e) => setScores((s) => ({ ...s, [c.section_id]: e.target.value === '' ? '' : Math.max(0, Math.min(100, Number(e.target.value))) }))} /><bdi dir="ltr">{bandFor(c.grade_scale, Number(scores[c.section_id]) || 0).letter}</bdi></span></td>
                <td>{need === null ? t('صدرت كل العلامات', 'All grades are in') : need <= 0 ? <Status value={[t('ضمنته', 'Already secured'), 'ok']} /> : need > 100 ? <Status value={[t(`أعلى ممكن ${num(state.earned + state.open)}%`, `Highest possible ${num(state.earned + state.open)}%`), 'bad']} /> : t(`معدل ${pct(need)} في الـ${num(state.open)}% المتبقية`, `${pct(need)} average on the remaining ${num(state.open)}%`)}</td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
    </div>
  )
}

function Goal({ data, onSaved }) {
  const { t, num, of } = useI18n()
  const [value, setValue] = useState(data.target_gpa ?? '')
  const [save, busy] = useAction(studentApi, 'goal')
  const gap = data.target_gpa && data.transcript.gpa !== null ? data.target_gpa - data.transcript.gpa : null
  return (
    <form className="stack" onSubmit={async (e) => { e.preventDefault(); if ((await save({ body: { target_gpa: value || null } })).ok) onSaved() }}>
      {gap !== null && <Meter label={t('معدلك من هدفك', 'GPA against goal')} value={(data.transcript.gpa / data.target_gpa) * 100} display={of(data.transcript.gpa, data.target_gpa)} />}
      {gap !== null && <p className="muted small">{gap <= 0 ? t('وصلت إلى هدفك.', 'You have reached your goal.') : t(`يفصلك عن هدفك ${num(gap)} نقطة.`, `${num(gap)} points to go.`)}</p>}
      <div className="row" style={{ alignItems: 'flex-end' }}><Field label={t('المعدل الذي تريده (من 4)', 'Target GPA (out of 4)')} type="number" min="1" max="4" step="0.05" value={value} onChange={(e) => setValue(e.target.value)} /><Button type="submit" busy={busy}>{t('حفظ الهدف', 'Save goal')}</Button></div>
    </form>
  )
}

function Advice() {
  const { t } = useI18n()
  const [ask, busy] = useAction(assistantApi, 'advice')
  const [result, setResult] = useState(null)
  return (
    <div className="stack">
      <p className="muted">{t('خطوات لهذا الأسبوع مبنية على علاماتك وحضورك وأعمالك.', 'Steps for this week, based on your grades, attendance and work.')}</p>
      {result && <ol className="stack" style={{ gap: 12 }}>{result.output.steps.map((s) => <li key={s.title}><strong>{s.title}</strong><p className="muted">{s.detail}</p></li>)}</ol>}
      {result?.demo && <p className="muted small">{t('قواعد ثابتة على سجلك، لأن خدمة التحليل غير مفعّلة على هذا الخادم.', 'Produced by fixed rules on your record, because the analysis service is not enabled on this server.')}</p>}
      <div><Button busy={busy} onClick={async () => { const r = await ask({}, { quiet: true }); if (r.ok) setResult(r.data) }}>{result ? t('تحديث الخطوات', 'Refresh') : t('اعرض خطواتي', 'Show my steps')}</Button></div>
    </div>
  )
}

export function StatisticsPage() {
  const { courseLabel, t, name, num, pct, date, fullDate, of } = useI18n()
  const query = useQuery(studentApi, 'statistics')
  const types = assessmentType(t)
  const badgeText = {
    punctual: [t('ملتزم بالمواعيد', 'Punctual'), t('10 تسليمات في موعدها', '10 submissions on time')], reader: [t('متابع للمحتوى', 'Reader'), t('إكمال 25 درساً', '25 lessons completed')],
    present: [t('حاضر دائماً', 'Always present'), t('حضور 90% فأكثر في كل مساق', '90% attendance in every course')], steady: [t('لا شيء متأخر', 'Nothing missing'), t('كل المساقات دون أعمال ناقصة', 'No missing work in any course')],
  }
  return (
    <>
      <PageHead title={t('إحصائياتي', 'My statistics')} text={t('هذه الصفحة تظهر لك وحدك.', 'Only you can see this page.')} />
      <Load query={query}>
        {(data) => {
          const { transcript, courses, submissions } = data
          const alerts = courses.filter((c) => c.risk.level !== 'ok')
          const rates = courses.map((c) => c.attendance?.rate).filter((r) => r !== null && r !== undefined)
          const handed = submissions.on_time + submissions.late + submissions.missing
          const terms = transcript.terms.map((x) => ({ name: name(x.term), gpa: x.gpa, cumulative: x.cumulative }))
          return (
            <div className="stack">
              <Stats items={[
                { label: t('المعدل التراكمي', 'Cumulative GPA'), value: num(transcript.gpa), note: t('من 4', 'out of 4') },
                { label: t('متوسط الحضور', 'Average attendance'), value: rates.length ? pct(rates.reduce((a, b) => a + b, 0) / rates.length) : '—', note: t(`في ${num(rates.length)} مساقات`, `across ${rates.length} courses`) },
                { label: t('تسليمات في موعدها', 'On-time submissions'), value: handed ? pct((submissions.on_time / handed) * 100) : '—', note: t(`${num(submissions.on_time)} من ${num(handed)}`, `${submissions.on_time} of ${handed}`) },
                { label: t('ساعات مجتازة', 'Credits passed'), value: num(transcript.passed_hours), note: transcript.degree_hours && t(`من ${num(transcript.degree_hours)}`, `of ${transcript.degree_hours}`) },
              ]} />
              {alerts.length > 0 && <Panel title={t('يحتاج انتباهك', 'Needs your attention')}><div className="grid cols-2">{alerts.map((c) => <RiskNote key={c.section_id} course={c.course} risk={c.risk} to={`/app/sections/${c.section_id}`} />)}</div></Panel>}
              <div className="grid cols-2">
                <Panel title={t('موقعك في شعبك', 'Where you stand')}><Position courses={courses} /></Panel>
                <Panel title={t('نتائجك عبر الفصل', 'Results over the term')}>{data.timeline.length ? <Lines rows={data.timeline.map((x, i) => ({ ...x, at: `${i}`, label: date(x.date), tip: `${x.code}: ${courseLabel(x.title)}` }))} x={{ key: 'label', label: t('العمل', 'Item') }} series={[{ key: 'percent', label: t('العلامة', 'Score') }]} format={pct} /> : <Empty title={t('لا علامات منشورة بعد', 'No grades published yet')} />}</Panel>
                <Panel title={t('المعدل عبر الفصول', 'GPA by term')}>{terms.length ? <Lines rows={terms} x={{ key: 'name', label: t('الفصل', 'Term') }} series={[{ key: 'gpa', label: t('معدل الفصل', 'Term GPA') }, { key: 'cumulative', label: t('التراكمي', 'Cumulative') }]} domain={[0, 4]} format={num} reference={data.target_gpa ? { value: data.target_gpa, label: t('هدفك', 'Your goal') } : undefined} /> : <Empty title={t('يظهر بعد أول فصل مكتمل', 'Appears after your first completed term')} />}</Panel>
                <Panel title={t('متوسطك حسب نوع العمل', 'Average by type of work')}>{data.by_type.length ? <Bars max={100} format={pct} rows={data.by_type.map((x) => ({ label: types[x.type], value: x.average, note: t(`${num(x.count)} مصححة`, `${x.count} graded`) }))} /> : <Empty title={t('لا علامات منشورة بعد', 'No grades published yet')} />}</Panel>
                <Panel title={t('تسليماتك', 'Your submissions')} action={<Link to="/app/tasks">{t('عرض التسليمات', 'View coursework')}</Link>}>
                  <div className="stack"><Split parts={[{ label: t('في الموعد', 'On time'), value: submissions.on_time, color: 'var(--chart-1)' }, { label: t('متأخر', 'Late'), value: submissions.late, color: 'var(--chart-2)' }, { label: t('لم يُسلم', 'Missing'), value: submissions.missing, color: 'var(--chart-4)' }]} /><p className="muted small">{t(`قادم: ${num(submissions.upcoming)} · بانتظار العلامة: ${num(submissions.awaiting_grade)}`, `Upcoming: ${submissions.upcoming} · Awaiting grade: ${submissions.awaiting_grade}`)}</p></div>
                </Panel>
                <Panel title={t('حضورك', 'Your attendance')} action={<Link to="/app/attendance">{t('السجل الكامل', 'Full record')}</Link>}>
                  <div className="stack">{courses.filter((c) => c.attendance).map((c) => <Meter key={c.section_id} label={name(c.course)} value={c.attendance.rate} display={t(`${pct(c.attendance.rate)} · المتبقي من الغياب: ${num(Math.max(0, c.attendance.remaining))}`, `${c.attendance.rate}% · ${Math.max(0, c.attendance.remaining)} absences left`)} tone={c.attendance.absent > c.attendance.allowed ? 'bad' : c.attendance.remaining <= 1 ? 'warn' : ''} />)}</div>
                </Panel>
              </div>
              <Panel title={t('ماذا لو؟', 'What if?')}><WhatIf data={data} /></Panel>
              <div className="grid cols-2">
                <Panel title={t('دقائق الدراسة في البوابة أسبوعياً', 'Study minutes in the portal by week')}>{data.activity.some((w) => w.minutes) ? <Columns rows={data.activity.map((w) => ({ ...w, label: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'numeric' }).format(new Date(w.week)), tip: t(`أسبوع ${fullDate(w.week)} · ${num(w.lessons)} دروس`, `Week of ${fullDate(w.week)} · ${w.lessons} lessons`) }))} x={{ key: 'label', label: t('الأسبوع', 'Week') }} series={{ key: 'minutes', label: t('دقائق', 'Minutes') }} format={num} /> : <Empty title={t('لا نشاط بعد', 'No activity yet')} text={t('يُحسب الوقت عند فتح الدروس.', 'Time counts while lessons are open.')} />}</Panel>
                <Panel title={t('خطوات مقترحة', 'Suggested steps')}><Advice /></Panel>
                <Panel title={t('دروس تستحق المراجعة', 'Lessons worth another look')} flush>{data.review_lessons.length ? <><ul className="list">{data.review_lessons.map((l) => <li key={l.id}><div className="grow"><Link className="title" to={`/app/lessons/${l.id}`}>{courseLabel(l.title)}</Link><p className="meta">{name(l.course)} · {courseLabel(l.quiz)} · {t(`إجابات خاطئة: ${num(l.questions)}`, `${l.questions} wrong`)}</p></div></li>)}</ul><p className="panel-foot muted small">{t('اختيرت لأنها تشرح أسئلة أخطأت فيها في كويزات نُشرت نتائجها.', 'Chosen because they explain questions you missed in quizzes with published results.')}</p></> : <Empty title={t('لا أخطاء تحتاج مراجعة', 'No mistakes to review')} text={t('تظهر هنا دروس تشرح ما تخطئ فيه في الكويزات.', 'Lessons that explain your quiz mistakes appear here.')} />}</Panel>
                <Panel title={t('هدفك', 'Your goal')}><Goal data={data} onSaved={query.reload} /></Panel>
                <Panel title={t('إنجازات', 'Achievements')} flush><ul className="list">{data.badges.map((b) => <li key={b.code}><div className="grow"><strong>{badgeText[b.code][0]}</strong><p className="meta">{badgeText[b.code][1]}</p></div><span className="num muted">{of(b.value, b.goal)}</span><Status value={b.earned ? [t('تحقق', 'Earned'), 'ok'] : [t('لم يتحقق', 'Not yet'), 'idle']} /></li>)}</ul></Panel>
              </div>
              <Note>{t('العلامة الحالية محسوبة من الأعمال التي نُشرت علاماتها فقط، وقد تتغير مع نشر علامات جديدة.', 'Current grades count only published work and may change as new grades appear.')}</Note>
            </div>
          )
        }}
      </Load>
    </>
  )
}
