import { useState } from 'react'
import { useQuery } from '../../../hooks/useApi.js'
import { TaskList } from '../../assignments/components/TaskList.jsx'
import { Empty, Load, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { studentApi } from '../studentSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

const groups = { todo: ['returned', 'open', 'draft', 'in_progress'], late: ['overdue'], exams: [], done: ['submitted', 'graded', 'awaiting'] }

export function TasksPage() {
  const { t, name, num } = useI18n()
  const query = useQuery(studentApi, 'tasks')
  const [tab, setTab] = useState('todo')
  const [course, setCourse] = useState('')
  const [type, setType] = useState('')
  const labels = { todo: t('مطلوب منك', 'To do'), late: t('فات موعده', 'Past due'), exams: t('الامتحانات', 'Exams'), done: t('المُسلم والمصحح', 'Submitted and graded') }
  const inTab = (task, key) => (key === 'exams' ? task.type === 'exam' : groups[key].includes(task.state) && (key === 'done' || task.type !== 'exam'))
  return (
    <>
      <PageHead title={t('التسليمات', 'Coursework')} text={t('كل واجب ومشروع وكويز وامتحان في فصلك الحالي.', 'Every assignment, project, quiz and exam this term.')} />
      <Load query={query}>
        {({ tasks }) => {
          const courses = [...new Map(tasks.map((x) => [x.course.id, x.course])).values()]
          const pool = tasks.filter((x) => (!course || String(x.course.id) === course) && (!type || x.type === type))
          const shown = pool.filter((x) => inTab(x, tab))
          return (
            <>
              <div className="tabs" role="tablist">{Object.entries(labels).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label} <span className="num">({num(pool.filter((x) => inTab(x, key)).length)})</span></button>)}</div>
              <div className="filters">
                <select className="input" aria-label={t('المساق', 'Course')} value={course} onChange={(e) => setCourse(e.target.value)}><option value="">{t('كل المساقات', 'All courses')}</option>{courses.map((c) => <option key={c.id} value={c.id}>{name(c)}</option>)}</select>
                <select className="input" aria-label={t('النوع', 'Type')} value={type} onChange={(e) => setType(e.target.value)}><option value="">{t('كل الأنواع', 'All types')}</option>{Object.entries(assessmentType(t)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </div>
              <Panel flush>{shown.length ? <TaskList key={tab} tasks={tab === 'done' ? shown.toReversed() : shown} /> : <Empty title={tab === 'late' ? t('لا شيء متأخر', 'Nothing past due') : t('القائمة فارغة', 'Nothing here')} />}</Panel>
            </>
          )
        }}
      </Load>
    </>
  )
}
