import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Empty, Load, PageHead, Panel, Stats, Table } from '../../../components/ui/ui.jsx'
import { studentApi } from '../studentSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

export function GradesPage() {
  const { t, num } = useI18n()
  const query = useQuery(studentApi, 'statistics')
  return (
    <>
      <PageHead title={t('العلامات', 'Grades')} text={t('علامات الفصل الحالي وكشف العلامات للفصول السابقة.', 'This term’s grades and the transcript of earlier terms.')} />
      <Load query={query}>
        {({ transcript, courses }) => (
          <div className="stack">
            <Stats items={[
              { label: t('المعدل التراكمي', 'Cumulative GPA'), value: num(transcript.gpa), note: t('من 4', 'out of 4') },
              { label: t('الساعات المجتازة', 'Credits passed'), value: num(transcript.passed_hours), note: transcript.degree_hours && t(`من ${num(transcript.degree_hours)} للتخرج`, `of ${transcript.degree_hours} to graduate`) },
              { label: t('مساقات هذا الفصل', 'Courses this term'), value: num(courses.length) },
            ]} />
            <GradeTable courses={courses} terms={transcript.terms} />
          </div>
        )}
      </Load>
    </>
  )
}

function GradeTable({ courses, terms }) {
  const { courseLabel, t, name, num, pct, date, of, letter } = useI18n()
  const [params, setParams] = useSearchParams()
  const requested = params.get('view')
  const previous = terms.toReversed()
  const views = [
    ...courses.map((course) => ({ id: 'course-' + course.section_id, course })),
    ...previous.map((term) => ({ id: 'term-' + term.term.id, term })),
  ]
  const active = views.find((view) => view.id === requested) ?? views[0]
  if (!active) return <Panel><Empty title={t('لا توجد علامات بعد', 'No grades yet')} /></Panel>

  const { id: selected, course: c, term } = active
  const picker = (
    <select className="input grade-picker" aria-label={t('اختر المساق أو الفصل', 'Select course or term')}
      value={selected} onChange={(event) => {
        const next = new URLSearchParams(params)
        next.set('view', event.target.value)
        setParams(next, { replace: true })
      }}>
      {courses.length > 0 && <optgroup label={t('مساقات الفصل الحالي', 'Current courses')}>
        {courses.map((row) => <option key={row.section_id} value={'course-' + row.section_id}>{name(row.course)}</option>)}
      </optgroup>}
      {previous.length > 0 && <optgroup label={t('كشوف الفصول السابقة', 'Previous terms')}>
        {previous.map((row) => <option key={row.term.id} value={'term-' + row.term.id}>{name(row.term)}</option>)}
      </optgroup>}
    </select>
  )
  const summary = c
    ? <span aria-live="polite">{t('الحالية', 'Current')}: <strong className="num">{pct(c.grade)}</strong> {letter(c.letter)}</span>
    : <span aria-live="polite">{t('معدل الفصل', 'Term GPA')} <strong className="num">{num(term.gpa)}</strong> · {t('التراكمي', 'Cumulative')} <strong className="num">{num(term.cumulative)}</strong></span>

  return (
    <Panel className={c ? 'grade-tables' : 'grade-tables transcripts'} title={picker} action={summary} flush>
      {c ? (
        <Table key={selected} caption={name(c.course)} rows={c.assessments} empty={t('لا أعمال منشورة بعد', 'Nothing published yet')} columns={[
          { key: 'title', label: t('العمل', 'Item'), render: (a) => <Link to={`/app/assessments/${a.id}`}>{courseLabel(a.title)}</Link> }, { key: 'type', label: t('النوع', 'Type'), render: (a) => assessmentType(t)[a.type] },
          { key: 'due', label: t('الموعد', 'Date'), render: (a) => date(a.due_at) }, { key: 'weight', label: t('الوزن', 'Weight'), num: true, render: (a) => `${num(a.weight)}%` },
          { key: 'score', label: t('العلامة', 'Score'), num: true, render: (a) => (a.score === null ? <span className="muted">{t('لم تُنشر', 'Not published')}</span> : <strong>{of(a.score, a.max_score)}</strong>) },
        ]} />
      ) : (
        <Table key={selected} caption={name(term.term)} rows={term.courses} columns={[
          { key: 'code', label: t('الرمز', 'Code'), render: (c) => <span className="code">{c.code}</span> }, { key: 'name', label: t('المساق', 'Course'), render: name }, { key: 'credit_hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.credit_hours) },
          { key: 'score', label: t('العلامة', 'Score'), num: true, render: (c) => num(c.score) }, { key: 'letter', label: t('الرمز الحرفي', 'Letter'), render: (c) => <bdi dir="ltr">{c.letter}</bdi> }, { key: 'points', label: t('النقاط', 'Points'), num: true, render: (c) => num(c.points) },
        ]} />
      )}
    </Panel>
  )
}
