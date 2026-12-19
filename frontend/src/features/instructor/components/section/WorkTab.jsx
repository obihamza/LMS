import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAction } from '../../../../hooks/useApi.js'
import { AssessmentForm } from '../../../assignments/components/AssessmentForm.jsx'
import { Button, Modal, Note, Panel, Status, Table } from '../../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../../assignments/assessmentsSlice.js'
import { useI18n } from '../../../../utils/i18n.js'
import { assessmentType, courseStatus } from '../../../../utils/labels.js'

export function WorkTab({ section }) {
  const { courseLabel, t, num, dateTime } = useI18n()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [create, busy] = useAction(assessmentsApi, 'create')
  const weight = section.assessments.filter((a) => a.status === 'published').reduce((sum, a) => sum + a.weight, 0)
  return (
    <div className="stack">
      <div className="row between"><Button variant="primary" onClick={() => setCreating(true)}>{t('عمل جديد', 'New assessment')}</Button><Button to={`/app/question-generator?section=${section.id}`}>{t('مولّد الأسئلة', 'Question generator')}</Button></div>
      {weight !== 100 && <Note tone="warn">{t(`مجموع أوزان الأعمال المنشورة ${num(weight)}%. يجب أن يصل إلى 100% قبل اعتماد العلامات النهائية.`, `Published work adds up to ${weight}%. It must reach 100% before final grades.`)}</Note>}
      <Panel flush>
        <Table rows={section.assessments} empty={t('لم تُنشئ أي عمل بعد', 'No assessments yet')} columns={[
          { key: 'title', label: t('العنوان', 'Title'), render: (a) => <Link to={`/app/assessments/${a.id}`}>{courseLabel(a.title)}</Link> }, { key: 'type', label: t('النوع', 'Type'), render: (a) => assessmentType(t)[a.type] },
          { key: 'due', label: t('الموعد', 'Date'), render: (a) => dateTime(a.due_at) }, { key: 'weight', label: t('الوزن', 'Weight'), num: true, render: (a) => `${num(a.weight)}%` },
          { key: 'status', label: t('الحالة', 'Status'), render: (a) => <Status value={courseStatus(t)[a.status]} /> }, { key: 'waiting', label: t('ينتظر التصحيح', 'To grade'), num: true, render: (a) => (a.waiting ? <Link to={`/app/assessments/${a.id}/submissions`}>{num(a.waiting)}</Link> : num(0)) },
        ]} />
      </Panel>
      {creating && <Modal wide title={t('عمل جديد', 'New assessment')} onClose={() => setCreating(false)}><AssessmentForm busy={busy} saveLabel={t('حفظ كمسودة', 'Save as draft')} onCancel={() => setCreating(false)} onSubmit={async (body) => { const r = await create({ id: section.id, body }); if (!r.ok) return r.errors; navigate(`/app/assessments/${r.data.assessment.id}`); return null }} /></Modal>}
    </div>
  )
}
