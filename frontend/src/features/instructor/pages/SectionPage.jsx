import { SectionBoard } from '../../notifications/components/SectionBoard.jsx'
import { NavLink, useParams } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { Load, PageHead } from '../../../components/ui/ui.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { AnalyticsTab } from '../components/section/AnalyticsTab.jsx'
import { AttendanceTab } from '../components/section/AttendanceTab.jsx'
import { ContentTab } from '../components/section/ContentTab.jsx'
import { GradebookTab } from '../components/section/GradebookTab.jsx'
import { NoticesTab } from '../components/section/NoticesTab.jsx'
import { StudentsTab } from '../components/section/StudentsTab.jsx'
import { VideosTab } from '../components/section/VideosTab.jsx'
import { WorkTab } from '../components/section/WorkTab.jsx'

const panels = { board: SectionBoard, content: ContentTab, videos: VideosTab, work: WorkTab, students: StudentsTab, gradebook: GradebookTab, attendance: AttendanceTab, analytics: AnalyticsTab, announcements: NoticesTab }

export function SectionPage() {
  const { id, tab = 'content' } = useParams()
  const { t, name, num } = useI18n()
  const query = useQuery(coursesApi, 'detail', id)
  const labels = {
    board: t('نقاش الشعبة', 'Q&A'),
    content: t('المحتوى', 'Content'), videos: t('المحاضرات المصورة', 'Lectures'), work: t('الواجبات والاختبارات', 'Assessments'), students: t('الطلبة', 'Students'), gradebook: t('سجل العلامات', 'Gradebook'),
    attendance: t('الحضور', 'Attendance'), analytics: t('التحليلات', 'Analytics'), announcements: t('الإشعارات', 'Notices'),
  }
  const Tab = panels[tab] ?? ContentTab
  return (
    <Load query={query}>
      {(section) => (
        <>
          <PageHead title={name(section.course)} text={`${section.course.code} · ${t('شعبة', 'Section')} ${num(section.number)} · ${name(section.term)}`} />
          <nav className="tabs" aria-label={t('أقسام الشعبة', 'Section pages')}>{Object.entries(labels).map(([key, label]) => <NavLink key={key} to={`/app/sections/${id}/${key}`} className={key === tab ? 'active' : ''}>{label}</NavLink>)}</nav>
          <Tab section={section} reload={query.reload} />
        </>
      )}
    </Load>
  )
}
