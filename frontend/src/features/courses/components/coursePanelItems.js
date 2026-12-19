import { courseDescription } from '../utils/courseDescription.js'
import { assessmentType } from '../../../utils/labels.js'

/** Panel content for a student's section: where they stand and what is due next. */
export function studentPanel(i18n, { id, course, instructor, description, progress, grade, attendance, next }) {
  const { courseLabel, t, name, pct, dateTime } = i18n
  return {
    id, code: course.code, title: name(course), by: name(instructor), text: courseDescription(i18n.lang, course, description), to: `/app/sections/${id}`, action: t('افتح المساق', 'Open course'),
    meter: { label: t('الدروس المكتملة', 'Lessons completed'), value: progress, display: pct(progress) },
    facts: [
      [t('أقرب موعد تسليم', 'Nearest deadline'), next && dateTime(next.due_at), courseLabel(next?.title)],
      [t('العلامة الحالية', 'Current grade'), pct(grade)],
      [t('الحضور', 'Attendance'), pct(attendance)],
    ],
  }
}

/** Panel content for a section an instructor teaches. */
export function teachingPanel(i18n, section) {
  const { courseLabel, t, name, num, dateTime, ago } = i18n
  const next = section.next_assessment
  return {
    id: section.id, code: section.course.code, title: name(section.course), to: `/app/sections/${section.id}`, action: t('إدارة الشعبة', 'Manage section'),
    by: [`${t('شعبة', 'Section')} ${num(section.number)}`, section.department && name(section.department), name(section.term)].filter(Boolean).join(' · '),
    badge: section.waiting > 0 ? t(`${num(section.waiting)} للتصحيح`, `${section.waiting} to grade`) : null,
    facts: [
      [t('الطلبة', 'Students'), num(section.students_count)],
      [t('تنتظر التصحيح', 'Waiting for grading'), num(section.waiting)],
      [t('التقييم القادم', 'Next assessment'), next && dateTime(next.due_at), next && `${assessmentType(t)[next.type]}: ${courseLabel(next.title)}`],
      [t('آخر تسليم وصل', 'Latest submission'), section.latest_activity && ago(section.latest_activity.at), courseLabel(section.latest_activity?.title)],
    ],
  }
}
