import { useState } from 'react'
import { useQuery } from '../../../hooks/useApi.js'
import { Load, PageHead, Pager, Panel, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { auditAction } from '../utils/auditLabels.js'

const show = (value) => (Array.isArray(value) && value.every((item) => typeof item === 'string') ? value.join(', ') || '—' : value && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '—'))

export function AuditPage() {
  const { t, dateTime } = useI18n()
  const [filters, setFilters] = useState({ action: '', page: 1 })
  const query = useQuery(adminApi, 'audit', filters)
  const groups = { user: t('الحسابات', 'Accounts'), course: t('المساقات', 'Courses'), section: t('الشعب', 'Sections'), enrollment: t('التسجيل', 'Enrolment'), term: t('الفصول', 'Terms'), faculty: t('الكليات', 'Faculties'), department: t('الأقسام', 'Departments'), grades: t('العلامات', 'Grades'), review: t('التقييمات', 'Reviews'), payment: t('المدفوعات', 'Payments'), announcement: t('الإعلانات', 'Announcements'), report: t('التقارير', 'Reports') }
  return (
    <>
      <PageHead title={t('سجل العمليات', 'Audit log')} text={t('من غيّر ماذا ومتى. للقراءة فقط.', 'Who changed what, and when. Read only.')} />
      <div className="filters"><select className="input" aria-label={t('نوع العملية', 'Type')} value={filters.action} onChange={(e) => setFilters({ ...filters, action: e.target.value, page: 1 })}><option value="">{t('كل العمليات', 'All actions')}</option>{Object.entries(groups).map(([k, v]) => <option key={k} value={`${k}.`}>{v}</option>)}</select></div>
      <Load query={query}>
        {(page) => (
          <Panel flush>
            <Table paginate={false} rows={page.data} empty={t('لا عمليات', 'No entries')} columns={[
              { key: 'at', label: t('الوقت', 'Time'), render: (a) => dateTime(a.created_at) }, { key: 'action', label: t('العملية', 'Action'), render: (a) => <strong>{auditAction(t, a.action)}</strong> }, { key: 'actor', label: t('المنفذ', 'By'), render: (a) => a.actor?.name ?? t('النظام', 'System') },
              { key: 'change', label: t('التغيير', 'Change'), render: (a) => Object.entries(a.after ?? a.before ?? {}).filter(([k, v]) => !a.before || !a.after || show(a.before[k]) !== show(v)).map(([k, v]) => <div key={k} className="small" dir="ltr" style={{ textAlign: 'start' }}><span className="muted">{k}:</span> {a.before && a.after ? `${show(a.before[k])} → ${show(v)}` : show(v)}</div>) },
            ]} />
            <Pager onSize={(per_page) => setFilters((f) => ({ ...f, per_page, page: 1 }))} page={page} onPage={(n) => setFilters((f) => ({ ...f, page: n }))} />
          </Panel>
        )}
      </Load>
    </>
  )
}
