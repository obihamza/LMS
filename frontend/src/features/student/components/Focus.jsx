import { Link } from 'react-router-dom'
import { pickFocus } from '../../../utils/focus.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'
import { FocusCard } from '../../../components/common/FocusCard.jsx'
import { Button } from '../../../components/ui/ui.jsx'

/** The answer to "what should I do now?": one piece of work, why it comes first, and the button that opens it. */
export function Focus({ data }) {
  const { courseLabel, t, name, num, ago, dateTime, pct } = useI18n()
  const focus = pickFocus(data)
  const { task, next, course } = focus

  let view
  if (focus.kind === 'task') {
    const reasons = {
      in_progress: t('محاولتك مفتوحة والوقت يمشي', 'Your attempt is open and the clock is running'),
      returned: t('أعاده المدرّس إليك للتعديل', 'Your instructor sent this back for changes'),
      draft: t('بدأت به ولم تسلّمه بعد', 'You started this but have not handed it in'),
      overdue: task.late_penalty > 0 ? t(`فات موعده، ويُقبل بخصم ${num(task.late_penalty)}%`, `Past due, accepted with ${task.late_penalty}% off`) : t('فات موعده، وما زال يُقبل', 'Past due, but still accepted'),
      open: t('أقرب موعد عليك', 'Your nearest deadline'),
    }
    const actions = { in_progress: t('أكمل الحل', 'Continue'), returned: t('شاهد الملاحظات وعدّل', 'See the notes and revise'), draft: t('أكمل المسودة', 'Continue the draft'), overdue: t('سلّم الآن', 'Submit now'), open: task.type === 'quiz' ? t('افتح الكويز', 'Open the quiz') : t('ابدأ الحل', 'Start working') }
    view = {
      code: task.course.code, reason: reasons[task.state], title: courseLabel(task.title), to: `/app/assessments/${task.id}`, action: actions[task.state],
      note: `${assessmentType(t)[task.type]} · ${name(task.course)} · ${num(task.weight)}%`,
      when: [task.state === 'overdue' ? t('كان الموعد', 'It was due') : t('يُغلق', 'Closes'), ago(task.due_at), dateTime(task.due_at)],
    }
  } else if (focus.kind === 'lessons') {
    view = {
      code: course.course.code, reason: t('لا تسليمات عليك الآن، وهذا وقت مناسب للدروس', 'Nothing is due, so this is a good time for lessons'), title: t(`أكمل دروس ${name(course.course)}`, `Continue ${name(course.course)}`),
      to: `/app/sections/${course.section_id}`, action: t('افتح الدروس', 'Open the lessons'), note: t(`أنهيت ${pct(course.progress)} من الدروس`, `${pct(course.progress)} of the lessons done`),
    }
  } else {
    view = { photo: 'reading-room', reason: t('لا شيء مطلوب منك', 'Nothing is waiting'), title: t('أنهيت كل ما عليك', 'You are all caught up'), to: '/app/calendar', action: t('افتح التقويم', 'Open the calendar') }
  }

  const { to, action, ...card } = view
  return (
    <FocusCard {...card} next={next && <><span className="muted">{t('وبعده', 'Then')}</span> <Link to={`/app/assessments/${next.id}`}>{courseLabel(next.title)}</Link> <span className="muted">{name(next.course)}{t('، ', ', ')}{ago(next.due_at)}</span></>}>
      <Button variant="primary" to={to}>{action}</Button>
      {focus.kind === 'task' && <Button to="/app/tasks">{t('كل التسليمات', 'All coursework')}</Button>}
    </FocusCard>
  )
}
