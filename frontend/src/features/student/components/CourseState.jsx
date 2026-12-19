import { Status } from '../../../components/ui/ui.jsx'
import { useI18n } from '../../../utils/i18n.js'

export function CourseState({ state, prerequisite }) {
  const { t } = useI18n()
  const labels = {
    available: [t('متاح للتسجيل', 'Available to enrol'), 'ok'],
    enrolled: [t('مسجّل حالياً', 'Enrolled'), 'info'],
    passed: [t('تم الاجتياز', 'Passed'), 'ok'],
    full: [t('لا توجد مقاعد متاحة', 'No seats available'), 'warn'],
    closed: [t('التسجيل مغلق', 'Enrolment closed'), 'idle'],
    not_offered: [t('غير مطروح هذا الفصل', 'Not offered this term'), 'idle'],
    prerequisite: [prerequisite ? t(`اجتز ${prerequisite.code} أولاً`, `Pass ${prerequisite.code} first`) : t('متطلب غير مكتمل', 'Prerequisite missing'), 'warn'],
  }
  return <Status value={labels[state]} />
}
