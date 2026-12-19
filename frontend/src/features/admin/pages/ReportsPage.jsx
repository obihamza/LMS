import { apiBase } from '../../../services/api.js'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useQuery } from '../../../hooks/useApi.js'
import { Bars } from '../../../components/ui/charts.jsx'
import { Button, Load, PageHead, Panel, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { can } from '../../../utils/permissions.js'
import { roleName, userStatus } from '../../../utils/labels.js'

export function ReportsPage() {
  const { t, name, num, pct, of } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const [report, setReport] = useState('courses')
  const [term, setTerm] = useState('')
  const [search, setSearch] = useState('')
  const structure = useQuery(adminApi, 'structure')
  const query = useQuery(adminApi, 'report', { name: report, term })
  const course = { key: 'name', label: t('المساق', 'Course'), render: (r) => <><span className="code">{r.code}</span> {name(r)}</> }
  const reports = {
    courses: { label: t('أداء المساقات', 'Course performance'), columns: [course, { key: 'instructor', label: t('المدرّس', 'Instructor'), render: (r) => name(r.instructor) }, { key: 'students', label: t('الطلبة', 'Students'), num: true, render: (r) => of(r.students, r.capacity) }, { key: 'average', label: t('المتوسط', 'Average'), num: true, render: (r) => pct(r.average) }, { key: 'attendance', label: t('الحضور', 'Attendance'), num: true, render: (r) => pct(r.attendance) }, { key: 'progress', label: t('الدروس', 'Lessons'), num: true, render: (r) => pct(r.progress) }, { key: 'rating', label: t('التقييم', 'Rating'), num: true, render: (r) => num(r.rating) }, { key: 'attention', label: t('يحتاجون دعماً', 'Need support'), num: true, render: (r) => num(r.attention) }] },
    outcomes: { label: t('نتائج الفصل', 'Term outcomes'), chart: { key: 'pass_rate', max: 100, format: pct, title: t('نسبة النجاح', 'Pass rate') }, columns: [course, { key: 'graded', label: t('علامات نهائية', 'Final grades'), num: true, render: (r) => num(r.graded) }, { key: 'average', label: t('المتوسط', 'Average'), num: true, render: (r) => pct(r.average) }, { key: 'passed', label: t('الناجحون', 'Passed'), num: true, render: (r) => num(r.passed) }, { key: 'pass_rate', label: t('نسبة النجاح', 'Pass rate'), num: true, render: (r) => pct(r.pass_rate) }] },
    faculties: { label: t('الكليات', 'Faculties'), chart: { key: 'enrollments', format: num, title: t('التسجيلات', 'Enrolments') }, columns: [{ key: 'name', label: t('الكلية', 'Faculty'), render: name }, { key: 'enrollments', label: t('التسجيلات', 'Enrolments'), num: true, render: (r) => num(r.enrollments) }, { key: 'students', label: t('الطلبة', 'Students'), num: true, render: (r) => num(r.students) }] },
    users: { label: t('المستخدمون', 'Users'), noTerm: true, columns: [{ key: 'name', label: t('الاسم', 'Name') }, { key: 'email', label: t('البريد', 'Email') }, { key: 'role', label: t('النوع', 'Type'), render: (r) => roleName(t)[r.role] }, { key: 'status', label: t('الحالة', 'Status'), render: (r) => userStatus(t)[r.status][0] }, { key: 'department', label: t('القسم', 'Department') }, { key: 'number', label: t('الرقم الجامعي', 'Number'), num: true }] },
  }
  const current = reports[report]
  const termId = term || query.data?.term?.id || ''
  return (
    <>
      <PageHead title={t('التقارير', 'Reports')}><Button href={`${apiBase}/admin/reports/${report}?format=csv${current.noTerm ? '' : `&term=${termId}`}`}>{t('تصدير CSV', 'Export CSV')}</Button></PageHead>
      <div className="tabs" role="tablist">{Object.entries(reports).filter(([key]) => key !== 'users' || can(user, 'accounts')).map(([key, r]) => <button key={key} type="button" role="tab" aria-selected={key === report} className={key === report ? 'active' : ''} onClick={() => { setReport(key); setSearch('') }}>{r.label}</button>)}</div>
      <div className="filters"><input className="input grow" type="search" aria-label={t('تصفية النتائج', 'Filter rows')} placeholder={t('تصفية النتائج', 'Filter rows')} value={search} onChange={(e) => setSearch(e.target.value)} />{!current.noTerm && <select className="input" aria-label={t('الفصل', 'Term')} value={termId} onChange={(e) => setTerm(e.target.value)}>{structure.data?.terms.map((x) => <option key={x.id} value={x.id}>{name(x)}</option>)}</select>}</div>
      <Load query={query}>
        {({ rows }) => {
          const shown = rows.filter((r) => Object.values(r).join(' ').toLowerCase().includes(search.trim().toLowerCase()))
          return (
            <div className="stack">
              {current.chart && shown.length > 0 && <Panel title={current.chart.title}><Bars max={current.chart.max} format={current.chart.format} rows={shown.map((r) => ({ key: r.code, label: name(r), value: r[current.chart.key] }))} /></Panel>}
              <Panel flush><Table rowKey="none" rows={shown} empty={report === 'outcomes' ? t('لا علامات نهائية في هذا الفصل بعد', 'No final grades this term yet') : undefined} columns={current.columns} /></Panel>
            </div>
          )
        }}
      </Load>
    </>
  )
}
