import { useI18n } from '../../../utils/i18n.js'
import { FocusCard } from '../../../components/common/FocusCard.jsx'
import { Button } from '../../../components/ui/ui.jsx'

/** The answer to "who is waiting for me?": the person who has waited longest, and what they need. */
export function TeacherFocus({ data }) {
  const { courseLabel, t, name, num, ago, dateTime } = useI18n()
  const { people, counts } = data.waiting
  if (!people.length) {
    return (
      <FocusCard photo="reading-room" reason={t('لا أحد ينتظرك', 'Nobody is waiting')} title={t('أنهيت كل ما عليك', 'You are all caught up')} note={t('لا تصحيح ولا أعذار ولا رسائل جديدة.', 'No grading, excuses or new messages.')}>
        <Button variant="primary" to="/app/calendar">{t('افتح التقويم', 'Open the calendar')}</Button>
      </FocusCard>
    )
  }
  const [person] = people
  const [item] = person.items
  const view = {
    submission: { note: courseLabel(item.title), to: `/app/grading/${item.id}`, action: t('صحّح عمله', 'Grade their work') },
    excuse: { note: t('عذر غياب ينتظر قرارك', 'An absence excuse needs your decision'), to: `/app/sections/${item.section_id}/attendance`, action: t('راجع العذر', 'Review the excuse') },
    message: { note: t('رسالة لم تُقرأ', 'An unread message'), to: `/app/messages/${person.id}`, action: t('اقرأ الرسالة وردّ', 'Read and reply') },
  }[item.kind]
  const total = [counts.submission > 0 && t(`للتصحيح: ${num(counts.submission)}`, `${counts.submission} to grade`), counts.excuse > 0 && t(`أعذار: ${num(counts.excuse)}`, `${counts.excuse} excuses`), counts.message > 0 && t(`رسائل: ${num(counts.message)}`, `${counts.message} messages`)].filter(Boolean).join(' · ')
  return (
    <FocusCard code={item.course?.code} photo={item.course ? undefined : 'reading-room'} reason={t('الأطول انتظاراً', 'Waiting the longest')} title={person.name} note={[view.note, item.course && name(item.course)].filter(Boolean).join(' · ')} when={[t('بدأ انتظاره', 'Waiting began'), ago(person.since), dateTime(person.since)]} next={total}>
      <Button variant="primary" to={view.to}>{view.action}</Button>
      {counts.submission > 0 && <Button to="/app/grading">{t('كل التصحيح', 'All grading')}</Button>}
    </FocusCard>
  )
}
