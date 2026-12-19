import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { PagedList, Button, Confirm, Empty, Load, Note, PageHead, Pager, Panel, Stats, Status, Table } from '../../../components/ui/ui.jsx'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { paymentStatus } from '../../../utils/labels.js'
import { can } from '../../../utils/permissions.js'

export function PaymentsPage() {
  const { t, name, num, money, dateTime } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const [filters, setFilters] = useState({ status: '', page: 1 })
  const query = useQuery(adminApi, 'payments', filters)
  const [refunding, setRefunding] = useState(null)
  const [refund, busy] = useAction(adminApi, 'refund')
  const statuses = paymentStatus(t)
  const modes = {
    off: ['', t('الدفع متوقف، وكل المساقات مجانية الآن. يفعّله مسؤول الخادم من ملف الإعدادات.', 'Payments are off and every course is free. The server administrator turns them on in the settings file.')],
    demo: ['warn', t('وضع تجريبي: لا بطاقات ولا أموال. مخصص للعرض فقط.', 'Practice mode: no cards and no money. For demonstration only.')],
    stripe: ['warn', t('وضع اختبار Stripe: بطاقات الاختبار فقط، ولا تتحرك أموال حقيقية.', 'Stripe test mode: test cards only, and no real money moves.')],
  }
  return (
    <>
      <PageHead title={t('المدفوعات', 'Payments')} text={t('رسوم المساقات المميزة وحالة كل عملية.', 'Premium course fees and the state of each payment.')} />
      <Load query={query}>
        {({ mode, currency, premium, totals, payments }) => {
          const sum = (status) => totals.filter((x) => x.status === status)
          const shown = (status) => (sum(status).length ? sum(status).map((x) => money(x.amount, x.currency)).join(' + ') : money(0, currency))
          const count = (status) => t(`العمليات: ${num(sum(status).reduce((n, x) => n + x.count, 0))}`, `Payments: ${sum(status).reduce((n, x) => n + x.count, 0)}`)
          return (
            <div className="stack">
              <Note tone={modes[mode][0]}>{modes[mode][1]}</Note>
              <Stats items={[{ label: t('مدفوع', 'Paid'), value: shown('paid'), note: count('paid') }, { label: t('قيد الدفع', 'In progress'), value: shown('pending'), note: count('pending') }, { label: t('مردود', 'Refunded'), value: shown('refunded'), note: count('refunded') }]} />
              <Panel title={t('المساقات المميزة', 'Premium courses')} action={can(user, 'courses') && <Link to="/app/courses">{t('تعديل الرسوم', 'Edit fees')}</Link>} flush>
                {premium.length ? <PagedList items={premium}>{(visible) => <ul className="list">{visible.map((c) => <li key={c.id}><div className="grow"><span className="code">{c.code}</span> <strong>{name(c)}</strong></div><span className="num">{money(c.price, currency)}</span></li>)}</ul>}</PagedList> : <Empty title={t('لا مساقات برسوم', 'No courses with a fee')} text={t('تُحدد الرسوم من صفحة المساقات.', 'Set a fee from the Courses page.')} />}
              </Panel>
              <Panel title={t('العمليات', 'Payments')} action={<select className="input" aria-label={t('الحالة', 'Status')} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}><option value="">{t('كل الحالات', 'All statuses')}</option>{Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>} flush>
                <Table paginate={false} rows={payments.data} empty={t('لا عمليات', 'No payments')} columns={[
                  { key: 'student', label: t('الطالب', 'Student'), render: (p) => (can(user, 'enrollment') ? <Link to={`/app/students/${p.student.id}`}>{p.student.name}</Link> : <strong>{p.student.name}</strong>) },
                  { key: 'course', label: t('المساق', 'Course'), render: (p) => name(p.section.course) }, { key: 'amount', label: t('المبلغ', 'Amount'), num: true, render: (p) => money(p.amount, p.currency) },
                  { key: 'at', label: t('التاريخ', 'Date'), render: (p) => dateTime(p.paid_at ?? p.created_at) }, { key: 'status', label: t('الحالة', 'Status'), render: (p) => <><Status value={statuses[p.status]} />{p.provider === 'demo' && <div className="muted small">{t('تجريبية', 'Practice')}</div>}</> },
                  { key: 'act', label: '', render: (p) => p.status === 'paid' && <Button small variant="danger" onClick={() => setRefunding(p)}>{t('رد المبلغ', 'Refund')}</Button> },
                ]} />
                <Pager onSize={(per_page) => setFilters((f) => ({ ...f, per_page, page: 1 }))} page={payments} onPage={(n) => setFilters((f) => ({ ...f, page: n }))} />
              </Panel>
            </div>
          )
        }}
      </Load>
      {refunding && <Confirm title={t('رد المبلغ كاملاً؟', 'Refund the full amount?')} text={t(`يُرد ${money(refunding.amount, refunding.currency)} إلى ${refunding.student.name} وينتهي التسجيل في ${name(refunding.section.course)}. لا يمكن التراجع.`, `${money(refunding.amount, refunding.currency)} goes back to ${refunding.student.name}, and their enrolment in ${name(refunding.section.course)} ends. This cannot be undone.`)} action={t('رد المبلغ', 'Refund')} busy={busy} onClose={() => setRefunding(null)} onConfirm={async () => { await refund({ id: refunding.id }); setRefunding(null); query.reload() }} />}
    </>
  )
}
