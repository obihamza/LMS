import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Empty, Load, PageHead, Panel, Stats, Table } from '../../../components/ui/ui.jsx'
import { studentApi } from '../studentSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

export function GradesPage() {
  const { courseLabel, t, name, num, pct, date, of, letter } = useI18n()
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
            <div className="grid cols-2">{courses.map((c) => (
              <Panel key={c.section_id} title={name(c.course)} action={<span>{t('الحالية', 'Current')}: <strong className="num">{pct(c.grade)}</strong> {letter(c.letter)}</span>} flush>
                <Table caption={name(c.course)} rows={c.assessments} empty={t('لا أعمال منشورة بعد', 'Nothing published yet')} columns={[
                  { key: 'title', label: t('العمل', 'Item'), render: (a) => <Link to={`/app/assessments/${a.id}`}>{courseLabel(a.title)}</Link> }, { key: 'type', label: t('النوع', 'Type'), render: (a) => assessmentType(t)[a.type] },
                  { key: 'due', label: t('الموعد', 'Date'), render: (a) => date(a.due_at) }, { key: 'weight', label: t('الوزن', 'Weight'), num: true, render: (a) => `${num(a.weight)}%` },
                  { key: 'score', label: t('العلامة', 'Score'), num: true, render: (a) => (a.score === null ? <span className="muted">{t('لم تُنشر', 'Not published')}</span> : <strong>{of(a.score, a.max_score)}</strong>) },
                ]} />
              </Panel>
            ))}</div>
            {transcript.terms.length === 0 && <Panel title={t('كشف العلامات', 'Transcript')}><Empty title={t('لا فصول مكتملة بعد', 'No completed terms yet')} /></Panel>}
            <div className="grid cols-2">{transcript.terms.toReversed().map((term) => (
              <Panel key={term.term.id} title={name(term.term)} action={<span>{t('معدل الفصل', 'Term GPA')} <strong className="num">{num(term.gpa)}</strong> · {t('التراكمي', 'Cumulative')} <strong className="num">{num(term.cumulative)}</strong></span>} flush>
                <Table caption={name(term.term)} rows={term.courses} columns={[
                  { key: 'code', label: t('الرمز', 'Code'), render: (c) => <span className="code">{c.code}</span> }, { key: 'name', label: t('المساق', 'Course'), render: name }, { key: 'credit_hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.credit_hours) },
                  { key: 'score', label: t('العلامة', 'Score'), num: true, render: (c) => num(c.score) }, { key: 'letter', label: t('الرمز الحرفي', 'Letter'), render: (c) => <bdi dir="ltr">{c.letter}</bdi> }, { key: 'points', label: t('النقاط', 'Points'), num: true, render: (c) => num(c.points) },
                ]} />
              </Panel>
            ))}</div>
          </div>
        )}
      </Load>
    </>
  )
}
