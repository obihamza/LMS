import { useNavigate, useParams } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { Cover } from '../../../components/common/Architecture.jsx'
import { Button, Empty, Load, Note, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { paymentsApi } from '../paymentsSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { paymentStatus } from '../../../utils/labels.js'
import { useCheckout } from '../hooks/useCheckout.js'

/** Every fee this student has paid or started to pay. */
export function PaymentsPage() {
  const { t, name, money, dateTime } = useI18n()
  const query = useQuery(paymentsApi, 'list')
  return (
    <>
      <PageHead title={t('مدفوعاتي', 'My payments')} text={t('رسوم المساقات المميزة فقط. بقية المساقات مجانية.', 'Fees for premium courses only. All other courses are free.')} />
      <Load query={query}>
        {({ payments }) => <Panel flush>{payments.length ? <Table rows={payments} columns={[
          { key: 'course', label: t('المساق', 'Course'), render: (p) => <strong>{name(p.section.course)}</strong> }, { key: 'term', label: t('الفصل', 'Term'), render: (p) => name(p.section.term) },
          { key: 'amount', label: t('المبلغ', 'Amount'), num: true, render: (p) => money(p.amount, p.currency) }, { key: 'at', label: t('التاريخ', 'Date'), render: (p) => dateTime(p.paid_at ?? p.created_at) },
          { key: 'status', label: t('الحالة', 'Status'), render: (p) => <Status value={paymentStatus(t)[p.status]} /> }, { key: 'open', label: '', render: (p) => <Button small to={`/app/payments/${p.id}`}>{t('التفاصيل', 'Details')}</Button> },
        ]} /> : <Empty title={t('لا مدفوعات', 'No payments')} />}</Panel>}
      </Load>
    </>
  )
}

/** Practice mode: the student chooses what a bank would answer. There is no card form on purpose. */
function PracticeCheckout({ payment, onDone }) {
  const { t, money } = useI18n()
  const [finish, busy] = useAction(paymentsApi, 'finishDemo')
  const choose = async (outcome) => {
    await finish({ id: payment.id, body: { outcome } })
    onDone()
  }
  return (
    <div className="stack">
      <Note tone="warn">{t('وضع تجريبي: لا تُطلب بطاقة ولا يتحرك أي مبلغ. في وضع الاختبار تُفتح هنا صفحة Stripe.', 'Practice mode: no card is asked for and no money moves. In test mode, Stripe’s own page opens here.')}</Note>
      <div className="row"><Button variant="primary" busy={busy} onClick={() => choose('paid')}>{t(`إتمام دفع تجريبي بقيمة ${money(payment.amount, payment.currency)}`, `Complete a practice payment of ${money(payment.amount, payment.currency)}`)}</Button><Button busy={busy} onClick={() => choose('failed')}>{t('محاكاة رفض البطاقة', 'Simulate a declined card')}</Button></div>
    </div>
  )
}

export function PaymentPage() {
  const { id } = useParams()
  const { t, name, num, money, dateTime, time } = useI18n()
  const navigate = useNavigate()
  const query = useQuery(paymentsApi, 'detail', id)
  const [pay, busy] = useCheckout()
  const explain = {
    pending: t('لم يكتمل الدفع بعد. مقعدك محجوز حتى انتهاء المهلة.', 'The payment is not finished. Your seat is kept until the time runs out.'),
    failed: t('لم تنجح العملية ولم يُخصم أي مبلغ. يمكنك المحاولة من جديد.', 'The payment did not go through and you were not charged. You can try again.'),
    expired: t('انتهت المهلة ولم يُخصم أي مبلغ. يمكنك البدء من جديد.', 'The time ran out and you were not charged. You can start again.'),
    refunded: t('رُدّ المبلغ كاملاً وانتهى تسجيلك في هذه الشعبة.', 'The full amount was returned and your enrolment in this section ended.'),
  }
  return (
    <Load query={query}>
      {({ payment, enrolled }) => {
        const { course } = payment.section
        const again = ['failed', 'expired'].includes(payment.status)
        return (
          <>
            <PageHead title={t('رسوم المساق', 'Course fee')} text={name(course)}><Button to="/app/payments">{t('كل المدفوعات', 'All payments')}</Button></PageHead>
            <div className="grid cols-main">
              <Panel title={payment.status === 'paid' ? t('إيصال', 'Receipt') : t('ملخص الدفع', 'Payment summary')} action={<Status value={paymentStatus(t)[payment.status]} />}>
                <div className="stack">
                  <dl className="receipt">
                    <div><dt>{t('المساق', 'Course')}</dt><dd>{name(course)} <span className="code">{course.code}</span></dd></div>
                    <div><dt>{t('الشعبة والفصل', 'Section and term')}</dt><dd>{num(payment.section.number)} · {name(payment.section.term)}</dd></div>
                    <div><dt>{t('رقم العملية', 'Payment number')}</dt><dd className="num">{payment.id}</dd></div>
                    {payment.paid_at && <div><dt>{t('وقت الدفع', 'Paid at')}</dt><dd>{dateTime(payment.paid_at)}</dd></div>}
                    {payment.refunded_at && <div><dt>{t('وقت الرد', 'Refunded at')}</dt><dd>{dateTime(payment.refunded_at)}</dd></div>}
                    {payment.status === 'pending' && <div><dt>{t('المهلة حتى', 'Open until')}</dt><dd>{time(payment.expires_at)}</dd></div>}
                    <div className="receipt-total"><dt>{t('المجموع', 'Total')}</dt><dd>{money(payment.amount, payment.currency)}</dd></div>
                  </dl>
                  {explain[payment.status] && <p>{explain[payment.status]}</p>}
                  {payment.status === 'paid' && (enrolled ? <Note tone="ok">{t('أنت مسجل في المساق.', 'You are enrolled in the course.')}</Note> : <Note tone="warn">{t('وصل المبلغ، لكنك غير مسجل في الشعبة الآن. مركز الحاسوب يرى ذلك ويقرر رد المبلغ.', 'The fee arrived, but you are not enrolled in this section now. The Computer Center can see this and decides on a refund.')}</Note>)}
                  {payment.status === 'pending' && payment.provider === 'demo' && <PracticeCheckout payment={payment} onDone={query.reload} />}
                  {payment.status === 'pending' && payment.provider === 'stripe' && <div className="row"><Button variant="primary" busy={busy} onClick={() => pay(payment.section.id)}>{t('متابعة الدفع', 'Continue to payment')}</Button><Button onClick={query.reload}>{t('تحديث الحالة', 'Check again')}</Button></div>}
                  {again && <div><Button variant="primary" busy={busy} onClick={() => pay(payment.section.id)}>{t('حاول من جديد', 'Try again')}</Button></div>}
                  {payment.status === 'paid' && enrolled && <div><Button variant="primary" onClick={() => navigate(`/app/sections/${payment.section.id}`)}>{t('ادخل إلى المساق', 'Open course')}</Button></div>}
                  {payment.provider === 'demo' && payment.status !== 'pending' && <p className="muted small">{t('عملية تجريبية، لا قيمة مالية لها.', 'A practice payment with no monetary value.')}</p>}
                </div>
              </Panel>
              <div className="stack">
                <Cover code={course.code} />
                <p className="muted small">{t('بيانات البطاقة تُكتب في صفحة Stripe فقط ولا تصل إلى خوادم الجامعة.', 'Card details are entered only on Stripe’s page and never reach the university’s servers.')}</p>
              </div>
            </div>
          </>
        )
      }}
    </Load>
  )
}
