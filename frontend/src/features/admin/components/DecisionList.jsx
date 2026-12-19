import { useState } from 'react'
import { useAction } from '../../../hooks/useApi.js'
import { adminApi } from '../adminSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { Button, Confirm, Empty, Field, Modal } from '../../../components/ui/ui.jsx'

function ReturnForm({ item, onClose, onDone }) {
  const { t, name } = useI18n()
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [decide, busy] = useAction(adminApi, 'decideCourse')
  const submit = async (e) => {
    e.preventDefault()
    const r = await decide({ id: item.id, body: { status: 'draft', note } })
    if (r.ok) onDone()
    else setErrors(r.errors ?? {})
  }
  return (
    <Modal title={t('إعادة المساق للتعديل', 'Return course for changes')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p><span className="code">{item.code}</span> <strong>{name(item)}</strong></p>
        <Field as="textarea" rows={4} required maxLength={500} label={t('ما المطلوب تعديله؟', 'What should change?')} hint={item.person && t(`تصل هذه الملاحظة إلى ${name(item.person)}.`, `${name(item.person)} receives this note.`)} error={errors.note} value={note} onChange={(e) => setNote(e.target.value)} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('إعادة للتعديل', 'Return')}</Button></div>
      </form>
    </Modal>
  )
}

function SeatsForm({ item, onClose, onDone }) {
  const { t, name, num } = useI18n()
  const [capacity, setCapacity] = useState(Math.min(500, item.capacity + 10))
  const [errors, setErrors] = useState({})
  const [save, busy] = useAction(adminApi, 'updateSection')
  const submit = async (e) => {
    e.preventDefault()
    const { course_id, academic_term_id, instructor_id, number, status } = item
    const r = await save({ id: item.id, body: { course_id, academic_term_id, instructor_id, number, status, capacity } })
    if (r.ok) onDone()
    else setErrors(r.errors ?? {})
  }
  return (
    <Modal title={t('زيادة المقاعد', 'Add seats')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <p><strong>{name(item.course)}</strong> · {t('شعبة', 'Section')} {num(item.number)}</p>
        <Field type="number" required min={item.taken} max="500" label={t('السعة الجديدة', 'New capacity')} hint={t(`المسجلون الآن: ${num(item.taken)}. تأكد أن القاعة تتسع.`, `${item.taken} enrolled now. Check that the room is large enough.`)} error={errors.capacity} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}

function Decision({ item, onDone }) {
  const { t, name, num, money, ago, fullDate, rank } = useI18n()
  const [asking, setAsking] = useState(false)
  const [setStatus, deciding] = useAction(adminApi, 'setStatus')
  const [decideCourse, approving] = useAction(adminApi, 'decideCourse')
  const [updateTerm, closing] = useAction(adminApi, 'updateTerm')
  const [refund, refunding] = useAction(adminApi, 'refund')
  const close = () => setAsking(false)
  const finish = () => {
    close()
    onDone()
  }
  const decideAccount = async (status) => ((await setStatus({ id: item.id, body: { status } })).ok ? finish() : close())

  if (item.kind === 'account') {
    return (
      <li>
        <div className="grow"><strong>{name(item.person)}</strong><p>{t('يطلب حساب مدرّس', 'Asks for an instructor account')}{item.department && <> · {name(item.department)}</>}{item.rank && <> · {rank(item)}</>}</p><p className="meta">{item.email} · {ago(item.since)}</p></div>
        <div className="row"><Button small variant="primary" busy={deciding} onClick={() => decideAccount('active')}>{t('موافقة', 'Approve')}</Button><Button small variant="danger" onClick={() => setAsking(true)}>{t('رفض', 'Reject')}</Button></div>
        {asking && <Confirm title={t('رفض الطلب؟', 'Reject this request?')} text={t(`لن يستطيع ${name(item.person)} الدخول. يمكنك تفعيل الحساب لاحقاً من صفحة المستخدمين.`, `${name(item.person)} will not be able to sign in. You can activate the account later from Users.`)} action={t('رفض', 'Reject')} busy={deciding} onClose={close} onConfirm={() => decideAccount('rejected')} />}
      </li>
    )
  }
  if (item.kind === 'course') {
    const approve = async () => {
      if ((await decideCourse({ id: item.id, body: { status: 'published' } })).ok) onDone()
    }
    return (
      <li>
        <div className="grow">
          <p><span className="code">{item.code}</span> <strong>{name(item)}</strong></p>
          <p className="prose quote">{t(item.description, item.description_en || item.description)}</p>
          <p className="meta">{t('مساق مقترح', 'Proposed course')} · {name(item.department)} · {t(`الساعات: ${num(item.credit_hours)}`, `${item.credit_hours} credits`)}{item.prerequisite && <> · {t('يتطلب', 'Requires')} {name(item.prerequisite)}</>}</p>
          <p className="meta">{name(item.person)} · {ago(item.since)}</p>
        </div>
        <div className="row"><Button small variant="primary" busy={approving} onClick={approve}>{t('اعتماد', 'Approve')}</Button><Button small onClick={() => setAsking(true)}>{t('إعادة للتعديل', 'Return')}</Button></div>
        {asking && <ReturnForm item={item} onClose={close} onDone={finish} />}
      </li>
    )
  }
  if (item.kind === 'payment') {
    const back = async () => ((await refund({ id: item.id })).ok ? finish() : close())
    return (
      <li>
        <div className="grow"><strong>{name(item.person)}</strong><p>{t(`دفع ${money(item.amount, item.currency)} لمساق ${name(item.course)} ولا يوجد تسجيل قائم فيه.`, `Paid ${money(item.amount, item.currency)} for ${name(item.course)} and is not enrolled now.`)}</p><p className="meta">{ago(item.since)}</p></div>
        <Button small onClick={() => setAsking(true)}>{t('رد المبلغ', 'Refund')}</Button>
        {asking && <Confirm title={t('رد المبلغ كاملاً؟', 'Refund the full amount?')} text={t(`يُرد ${money(item.amount, item.currency)} إلى ${name(item.person)}. لا يمكن التراجع.`, `${money(item.amount, item.currency)} goes back to ${name(item.person)}. This cannot be undone.`)} action={t('رد المبلغ', 'Refund')} busy={refunding} onClose={close} onConfirm={back} />}
      </li>
    )
  }
  if (item.kind === 'seats') {
    const left = item.capacity - item.taken
    return (
      <li>
        <div className="grow"><strong>{name(item.course)} · {t('شعبة', 'Section')} {num(item.number)}</strong><p>{left > 0 ? t(`المقاعد الباقية: ${num(left)} من ${num(item.capacity)}`, `${left} of ${item.capacity} seats left`) : t('امتلأت المقاعد', 'No seats left')}</p><p className="meta">{name(item.instructor)}</p></div>
        <div className="row"><Button small onClick={() => setAsking(true)}>{t('زيادة المقاعد', 'Add seats')}</Button><Button small to="/app/sections">{t('فتح شعبة ثانية', 'Open another section')}</Button></div>
        {asking && <SeatsForm item={item} onClose={close} onDone={finish} />}
      </li>
    )
  }
  if (item.kind === 'grades') {
    return (
      <li>
        <div className="grow"><strong>{name(item.course)} · {t('شعبة', 'Section')} {num(item.number)}</strong><p>{t(`انتهى الفصل ولم تُعتمد علامات نهائية. الطلبة: ${num(item.students)}`, `The term ended without approved final grades. Students: ${item.students}`)}</p><p className="meta">{name(item.instructor)} · {name(item.term)}</p></div>
        <Button small to={`/app/messages/${item.instructor.id}`}>{t('راسل المدرّس', 'Message instructor')}</Button>
      </li>
    )
  }
  if (item.kind === 'enrollment_open') {
    const { term } = item
    const stop = async () => ((await updateTerm({ id: term.id, body: { ...term, starts_on: term.starts_on.slice(0, 10), ends_on: term.ends_on.slice(0, 10), enrollment_open: false } })).ok ? finish() : close())
    return (
      <li>
        <div className="grow"><strong>{t('التسجيل ما زال مفتوحاً', 'Enrolment is still open')}</strong><p>{t(`نحن في الأسبوع ${num(item.week)} من الفصل، وما زال الطلبة قادرين على التسجيل والانسحاب.`, `It is week ${item.week}, and students can still enrol and withdraw.`)}</p><p className="meta">{name(term)}</p></div>
        <Button small onClick={() => setAsking(true)}>{t('إغلاق التسجيل', 'Close enrolment')}</Button>
        {asking && <Confirm tone="primary" title={t('إغلاق التسجيل؟', 'Close enrolment?')} text={t('لن يستطيع الطلبة التسجيل أو الانسحاب بأنفسهم. يبقى ذلك متاحاً لمركز الحاسوب، ويمكن فتحه من جديد من صفحة الكليات والفصول.', 'Students will no longer enrol or withdraw by themselves. The Computer Center still can, and you can reopen it from Faculties and terms.')} action={t('إغلاق التسجيل', 'Close enrolment')} busy={closing} onClose={close} onConfirm={stop} />}
      </li>
    )
  }
  const missing = item.kind === 'no_term'
  return (
    <li>
      <div className="grow">
        <strong>{missing ? t('لا يوجد فصل حالي', 'There is no current term') : t('الفصل القادم غير معرّف', 'The next term is not set up')}</strong>
        <p>{missing ? t('حدد الفصل الحالي لتعمل الشعب والحضور.', 'Set one so sections and attendance work.') : t(`ينتهي الفصل الحالي يوم ${fullDate(item.term.ends_on)}. أضف الفصل القادم ليبدأ فتح الشعب.`, `The current term ends on ${fullDate(item.term.ends_on)}. Add the next one so sections can open.`)}</p>
      </div>
      <Button small to="/app/structure">{t('الكليات والفصول', 'Faculties and terms')}</Button>
    </li>
  )
}

export function DecisionList({ items, onDone }) {
  const { t } = useI18n()
  if (!items.length) return <Empty title={t('لا شيء ينتظر قرارك', 'Nothing needs your decision')} text={t('تظهر الطلبات الجديدة هنا.', 'New requests appear here.')} />
  return <ul className="list decisions">{items.map((item) => <Decision key={`${item.kind}${item.id}`} item={item} onDone={onDone} />)}</ul>
}
