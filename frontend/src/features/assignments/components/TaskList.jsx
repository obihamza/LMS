import { Link } from 'react-router-dom'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType, taskState } from '../../../utils/labels.js'
import { PagedList, Status } from '../../../components/ui/ui.jsx'

export function TaskList({ tasks }) {
  const { courseLabel, t, name, dateTime, num, of } = useI18n()
  const states = taskState(t)
  return (
    <PagedList items={tasks}>{(visible) => (
      <ul className="list">
        {visible.map((task) => (
          <li key={task.id}>
            <div className="grow">
              <Link className="title" to={`/app/assessments/${task.id}`}>{courseLabel(task.title)}</Link>
              <p className="meta">{assessmentType(t)[task.type]}{task.course && ` · ${name(task.course)}`} · {t('الوزن', 'Weight')} {num(task.weight)}%</p>
              <p className="meta">{task.type === 'exam' ? t('الموعد', 'Date') : t('التسليم', 'Due')}: {dateTime(task.due_at)}{task.room && ` · ${courseLabel(task.room)}`}</p>
            </div>
            {task.score !== null && task.score !== undefined && <strong className="num">{of(task.score, task.max_score)}</strong>}
            <Status value={states[task.state]} />
          </li>
        ))}
      </ul>
    )}</PagedList>
  )
}
