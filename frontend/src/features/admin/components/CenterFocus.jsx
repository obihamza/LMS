import { useI18n } from '../../../utils/i18n.js'
import { FocusCard } from '../../../components/common/FocusCard.jsx'
import { Button } from '../../../components/ui/ui.jsx'

const showList = () => document.getElementById('decisions').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

/** The answer to "what needs a decision?": the first item of the list, in one sentence. */
export function CenterFocus({ items }) {
  const { t, name, num, ago, dateTime, fullDate } = useI18n()
  const [first] = items
  if (!first) {
    return (
      <FocusCard photo="library" reason={t('كل شيء محسوم', 'All settled')} title={t('لا شيء ينتظر قرارك', 'Nothing needs your decision')} note={t('لا طلبات معلقة ولا مواعيد قريبة تحتاج تدخلاً.', 'No pending requests and no dates that need action.')}>
        <Button variant="primary" to="/app/announcements">{t('الإعلانات والتقويم', 'Announcements')}</Button>
      </FocusCard>
    )
  }
  const view = {
    account: () => [first.person, t('يطلب حساب مدرّس', 'Asks for an instructor account'), name(first.department)],
    course: () => [name(first), t('مساق مقترح ينتظر الاعتماد', 'A proposed course awaiting approval'), first.person],
    payment: () => [first.person, t('مبلغ مدفوع دون تسجيل', 'A fee paid without an enrolment'), name(first.course)],
    no_term: () => [t('لا يوجد فصل حالي', 'There is no current term'), t('حدد الفصل الحالي لتعمل الشعب والحضور.', 'Set one so sections and attendance work.')],
    enrollment_open: () => [t('التسجيل ما زال مفتوحاً', 'Enrolment is still open'), t(`الأسبوع ${num(first.week)} من الفصل`, `Week ${first.week} of the term`)],
    next_term: () => [t('الفصل القادم غير معرّف', 'The next term is not set up'), t(`ينتهي الحالي يوم ${fullDate(first.term.ends_on)}`, `This one ends on ${fullDate(first.term.ends_on)}`)],
    grades: () => [name(first.course), t('علامات نهائية لم تُعتمد', 'Final grades not approved'), name(first.instructor)],
    seats: () => [name(first.course), t('الشعبة على وشك الامتلاء', 'The section is nearly full'), name(first.instructor)],
  }
  const [title, ...note] = view[first.kind]()
  const code = first.code ?? first.course?.code
  return (
    <FocusCard
      code={code} photo={code ? undefined : 'library'} title={title} note={note.filter(Boolean).join(' · ')}
      reason={first.since ? t('الأطول انتظاراً', 'Waiting the longest') : t('يحتاج قراراً', 'Needs a decision')}
      when={first.since && [t('وصل الطلب', 'Requested'), ago(first.since), dateTime(first.since)]}
      next={items.length > 1 && t(`القرارات المعلقة: ${num(items.length)}`, `${items.length} decisions pending`)}
    >
      <Button variant="primary" onClick={showList}>{t('اتخذ القرار', 'Decide')}</Button>
    </FocusCard>
  )
}
