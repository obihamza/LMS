import { useState } from 'react'
import { useQuery } from '../../../hooks/useApi.js'
import { CourseForm } from '../../courses/components/CourseForm.jsx'
import { Button, Load, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { instructorApi } from '../instructorSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { courseStatus } from '../../../utils/labels.js'

export function ProposalsPage() {
  const { t, name, num } = useI18n()
  const query = useQuery(instructorApi, 'courses')
  const [editing, setEditing] = useState(null)
  return (
    <>
      <PageHead title={t('مقترحات المساقات', 'Course proposals')} text={t('يراجع رئيس القسم أو مركز الحاسوب المقترح قبل نشره.', 'The Department Head or Computer Center reviews your proposal before publication.')}><Button variant="primary" onClick={() => setEditing({})}>{t('اقتراح مساق', 'Propose a course')}</Button></PageHead>
      <Load query={query}>
        {({ courses }) => <Panel flush><Table rows={courses} empty={t('لم تقترح أي مساق بعد', 'No proposals yet')} columns={[
          { key: 'code', label: t('الرمز', 'Code'), render: (c) => <span className="code">{c.code}</span> }, { key: 'name', label: t('المساق', 'Course'), render: name }, { key: 'hours', label: t('الساعات', 'Credits'), num: true, render: (c) => num(c.credit_hours) },
          { key: 'status', label: t('الحالة', 'Status'), render: (c) => <Status value={courseStatus(t)[c.status]} /> }, { key: 'edit', label: '', render: (c) => ['draft', 'pending'].includes(c.status) && <Button small onClick={() => setEditing({ course: c })}>{t('تعديل', 'Edit')}</Button> },
        ]} /></Panel>}
      </Load>
      {editing && <CourseForm course={editing.course} api={instructorApi} statuses={{ pending: t('إرسال للاعتماد', 'Send for approval'), draft: t('حفظ كمسودة', 'Keep as draft') }} onClose={() => setEditing(null)} onDone={() => { setEditing(null); query.reload() }} />}
    </>
  )
}
