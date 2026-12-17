import { useI18n } from '../../../utils/i18n.js'
import { FocusCard } from '../../../components/common/FocusCard.jsx'
import { Button } from '../../../components/ui/ui.jsx'

const showList = () => document.getElementById('decisions').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })

/** The answer to "what needs a decision?": the first item of the list, in one sentence. */
export function CenterFocus({ items }) {
  const { t, name, num, ago, dateTime } = useI18n()
  const [first] = items
  if (!first) {
    return (
      <FocusCard photo="library" reason={t('كل شيء محسوم', 'All settled')} title={t('لا شيء ينتظر قرارك', 'Nothing needs your decision')} note={t('لا طلبات معلقة ولا مواعيد قريبة تحتاج تدخلاً.', 'No pending requests and no dates that need action.')} />
    )
  }
  const view = {
    account: () => [first.person, t('يطلب حساب مدرّس', 'Asks for an instructor account'), name(first.department)],
    course: () => [name(first), t('مساق مقترح ينتظر الاعتماد', 'A proposed course awaiting approval'), first.person],
    no_term: () => [t('لا يوجد فصل حالي', 'There is no current term'), t('حدد الفصل الحالي لتعمل الشعب والحضور.', 'Set one so sections and attendance work.')],
  }
  const [title, ...note] = view[first.kind]()
  return (
    <FocusCard
      photo="library" title={title} note={note.filter(Boolean).join(' · ')}
      reason={first.since ? t('الأطول انتظاراً', 'Waiting the longest') : t('يحتاج قراراً', 'Needs a decision')}
      when={first.since && [t('وصل الطلب', 'Requested'), ago(first.since), dateTime(first.since)]}
      next={items.length > 1 && t(`القرارات المعلقة: ${num(items.length)}`, `${items.length} decisions pending`)}
    >
      <Button variant="primary" onClick={showList}>{t('اتخذ القرار', 'Decide')}</Button>
    </FocusCard>
  )
}
