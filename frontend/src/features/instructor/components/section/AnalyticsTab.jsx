import { Link } from 'react-router-dom'
import { useQuery } from '../../../../hooks/useApi.js'
import { Bars, Columns, Lines, Split } from '../../../../components/ui/charts.jsx'
import { Empty, Load, Panel, Stats } from '../../../../components/ui/ui.jsx'
import { instructorApi } from '../../instructorSlice.js'
import { useI18n } from '../../../../utils/i18n.js'
import { riskReason } from '../../../../utils/labels.js'

export function AnalyticsTab({ section }) {
  const { courseLabel, t, num, pct, date } = useI18n()
  const query = useQuery(instructorApi, 'analytics', section.id)
  const none = <Empty title={t('لا بيانات كافية بعد', 'Not enough data yet')} />
  return (
    <Load query={query}>
      {(d) => (
        <div className="stack">
          <Stats items={[{ label: t('الطلبة', 'Students'), value: num(d.totals.students) }, { label: t('متوسط العلامات', 'Average grade'), value: pct(d.totals.average) }, { label: t('الحضور', 'Attendance'), value: pct(d.totals.attendance) }, { label: t('إكمال الدروس', 'Lesson completion'), value: pct(d.totals.progress) }]} />
          <div className="grid cols-2">
            <Panel title={t('توزيع العلامات الحالية', 'Current grade distribution')}>{d.totals.average !== null ? <Columns rows={d.distribution} x={{ key: 'label', label: t('المدى', 'Range') }} series={{ key: 'count', label: t('عدد الطلبة', 'Students') }} format={num} /> : none}</Panel>
            <Panel title={t('متوسط كل عمل', 'Average by assessment')}>{d.assessments.length ? <Bars max={100} format={pct} rows={d.assessments.map((a) => ({ key: a.id, label: courseLabel(a.title), value: a.average, note: t(`صُحح ${num(a.graded)} من ${num(a.students)}`, `${a.graded} of ${a.students} graded`) }))} /> : none}</Panel>
            <Panel title={t('الحضور عبر اللقاءات', 'Attendance by meeting')}>{d.attendance_trend.length ? <Lines rows={d.attendance_trend.map((x) => ({ ...x, label: date(x.date) }))} x={{ key: 'label', label: t('اللقاء', 'Meeting') }} series={[{ key: 'rate', label: t('نسبة الحضور', 'Attendance') }]} format={pct} /> : none}</Panel>
            <Panel title={t('الأسئلة الأصعب', 'Hardest questions')}>{d.questions.length ? <Bars max={100} format={pct} rows={d.questions.map((q) => ({ key: q.id, label: q.body.length > 70 ? `${q.body.slice(0, 70)}…` : q.body, tip: q.body, value: q.correct, note: courseLabel(q.assessment) }))} /> : none}<p className="muted small" style={{ marginTop: 12 }}>{t('نسبة الإجابات الصحيحة، للأسئلة التي أجابها 5 طلبة فأكثر.', 'Share of correct answers, for questions with 5 or more responses.')}</p></Panel>
            <Panel title={t('التوزيع حسب الجنس', 'Gender distribution')}>{d.gender ? <><Split parts={[{ label: t('إناث', 'Female'), value: d.gender.female, color: 'var(--chart-1)' }, { label: t('ذكور', 'Male'), value: d.gender.male, color: 'var(--chart-3)' }]} /><p className="muted small" style={{ marginTop: 12 }}>{t('أعداد إجمالية فقط.', 'Totals only.')}</p></> : <p className="muted">{t('تُخفى الأعداد عندما تقل إحدى الفئتين عن 5، حماية لخصوصية الطلبة.', 'Hidden when either group has fewer than 5 students, to protect privacy.')}</p>}</Panel>
          </div>
          <Panel title={t('طلبة يحتاجون متابعة', 'Students to follow up')} flush>{d.attention.length ? <ul className="list">{d.attention.map((s) => <li key={s.id}><div className="grow"><Link className="title" to={`/app/messages/${s.id}`}>{s.name}</Link><p className="meta">{s.risk.reasons.map((r) => riskReason(t, r)).join(' · ')}</p></div></li>)}</ul> : <Empty title={t('لا أحد حالياً', 'No one right now')} />}</Panel>
        </div>
      )}
    </Load>
  )
}
