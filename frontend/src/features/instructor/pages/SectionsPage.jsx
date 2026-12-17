import { Link } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { CoursePanels } from '../../courses/components/CoursePanels.jsx'
import { teachingPanel } from '../../courses/components/coursePanelItems.js'
import { Empty, Load, PageHead, Panel, Table } from '../../../components/ui/ui.jsx'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'

export function SectionsPage() {
  const i18n = useI18n()
  const { t, name, num, of } = i18n
  const query = useQuery(coursesApi, 'list')
  const columns = [
    { key: 'code', label: t('الرمز', 'Code'), render: (s) => <span className="code">{s.course.code}</span> }, { key: 'name', label: t('المساق', 'Course'), render: (s) => <Link to={`/app/sections/${s.id}`}>{name(s.course)}</Link> },
    { key: 'number', label: t('الشعبة', 'Section'), num: true, render: (s) => num(s.number) }, { key: 'students_count', label: t('الطلبة', 'Students'), num: true, render: (s) => of(s.students_count, s.capacity) }, { key: 'term', label: t('الفصل', 'Term'), render: (s) => name(s.term) },
  ]
  return (
    <>
      <PageHead title={t('الشعب', 'Sections')} />
      <Load query={query}>
        {({ current }) => <div className="stack">{current.some((s) => s.term.is_current) ? <CoursePanels label={t('الفصل الحالي', 'Current term')} items={current.filter((s) => s.term.is_current).map((s) => teachingPanel(i18n, s))} /> : <Panel><Empty title={t('لا شعب هذا الفصل', 'No sections this term')} /></Panel>}<Panel title={t('فصول سابقة', 'Earlier terms')} flush><Table rows={current.filter((s) => !s.term.is_current)} columns={columns} /></Panel></div>}
      </Load>
    </>
  )
}
