import { DashboardMetrics } from '../../../components/ui/DashboardMetrics.jsx'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Bars, Columns, Lines } from '../../../components/ui/charts.jsx'
import { CenterFocus } from '../components/CenterFocus.jsx'
import { DecisionList } from '../components/DecisionList.jsx'
import { Button, Empty, Load, PageHead, Panel, Stats } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { can } from '../../../utils/permissions.js'
import { auditAction } from '../utils/auditLabels.js'

export function OverviewPage() {
  const { t, name, num, pct, money, ago, fullDate } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const query = useQuery(adminApi, 'dashboard')
  return (
    <>
      <PageHead title={t(`أهلاً ${name(user)}`, `Hello, ${name(user)}`)} text={query.data?.term && `${name(query.data.term)} · ${fullDate(query.data.term.starts_on)} – ${fullDate(query.data.term.ends_on)}`}>{can(user, 'reports') && <Button to="/app/reports">{t('التقارير', 'Reports')}</Button>}</PageHead>
      <Load query={query}>
        {(d) => (
          <div className="stack">
            <Stats items={[
              { label: t('إجمالي المستخدمين', 'Total Users'), value: num(d.totals.users) },
              d.totals.revenue && {
                label: t('الإيرادات', 'Revenue'),
                value: d.totals.revenue.map(({ amount, currency }) => money(amount, currency)).join(' + '),
              },
            ]} />
            <DashboardMetrics counts={[
              [t('الطلبة النشطون', 'Active students'), d.totals.students],
              [t('المدرّسون', 'Instructors'), d.totals.instructors],
              [t('الشعب', 'Sections'), d.totals.sections],
              [t('التسجيلات', 'Enrollments'), d.totals.enrollments],
            ]} rates={[
              [t('الحضور', 'Attendance'), d.totals.attendance],
              [t('متوسط العلامات', 'Avg. grade'), d.totals.average],
            ]} />
            <div className="dash-summary">
              <CenterFocus items={d.decisions} />
              <Panel title={t('الحضور حسب أسبوع الفصل', 'Attendance by week of term')}>{d.weekly_attendance.length ? <Lines height={142} rows={d.weekly_attendance.map((w) => ({ ...w, tip: t(`الأسبوع ${num(w.week)}`, `Week ${w.week}`) }))} x={{ key: 'week', label: t('الأسبوع', 'Week') }} series={[{ key: 'rate', label: t('نسبة الحضور', 'Attendance') }]} format={pct} /> : <Empty title={t('لا حضور مسجل بعد', 'No attendance yet')} />}</Panel>
            </div>
            <div id="decisions"><Panel title={t('ما الذي يحتاج قراراً؟', 'What needs a decision?')} flush><DecisionList items={d.decisions} onDone={query.reload} /></Panel></div>
            <div className="grid cols-2">
              <Panel title={t('المساقات الأكثر تسجيلاً', 'Most enrolled courses')} action={can(user, 'reports') && <Link to="/app/reports">{t('التقرير الكامل', 'Full report')}</Link>}><Bars format={num} rows={d.top_courses.map((c) => ({ key: c.id, label: name(c), note: c.instructor, value: c.students }))} /></Panel>
              <Panel title={t('التسجيلات حسب الفصل', 'Enrolments by term')}><Columns height={182} rows={d.trend.map((x) => ({ ...x, label: name(x) }))} x={{ key: 'label', label: t('الفصل', 'Term') }} series={{ key: 'enrollments', label: t('التسجيلات', 'Enrolments') }} format={num} /></Panel>
              <Panel title={t('التسجيلات حسب الكلية', 'Enrolments by faculty')}><Bars format={num} rows={d.faculties.map((f) => ({ label: name(f), value: f.enrollments, note: t(`الطلبة: ${num(f.students)}`, `${f.students} students`) }))} /></Panel>
              {can(user, 'audit') && <Panel title={t('آخر العمليات', 'Recent activity')} action={<Link to="/app/audit">{t('السجل الكامل', 'Full log')}</Link>} flush><ul className="list">{d.audit.map((a) => <li key={a.id}><div className="grow"><strong>{auditAction(t, a.action)}</strong><p className="meta">{a.actor ? name(a.actor) : t('النظام', 'System')}</p></div><span className="meta">{ago(a.created_at)}</span></li>)}</ul></Panel>}
            </div>
          </div>
        )}
      </Load>
    </>
  )
}
