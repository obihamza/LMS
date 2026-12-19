import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useQuery } from '../../../../hooks/useApi.js'
import { PagedList, Button, Confirm, Empty, Load, Panel } from '../../../../components/ui/ui.jsx'
import { instructorApi } from '../../instructorSlice.js'
import { useI18n } from '../../../../utils/i18n.js'

export function GradebookTab({ section }) {
  const { courseLabel, t, num, pct } = useI18n()
  const query = useQuery(instructorApi, 'gradebook', section.id)
  const [finalize, busy] = useAction(instructorApi, 'finalize')
  const [asking, setAsking] = useState(false)
  return (
    <Load query={query}>
      {({ assessments, students, total_weight: total }) => !assessments.length || !students.length ? <Panel><Empty title={t('يظهر السجل بعد نشر عمل وتسجيل طلبة', 'The gradebook appears once work is published and students enrol')} /></Panel> : (
        <div className="stack">
          <div className="row between"><span className="muted">{t(`مجموع الأوزان ${num(total)}%. علامة * تعني أنها لم تُنشر للطالب.`, `Weights total ${total}%. An asterisk marks an unpublished grade.`)}</span>{section.term.is_current && <Button onClick={() => setAsking(true)}>{t('اعتماد العلامات النهائية', 'Finalise grades')}</Button>}</div>
          <Panel flush>
            <PagedList items={students}>{(visible) => (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">{t('الطالب', 'Student')}</th>{assessments.map((a) => <th key={a.id} scope="col"><Link to={`/app/assessments/${a.id}/submissions`}>{courseLabel(a.title)}</Link><br /><span className="num">{num(a.weight)}% · /{num(a.max_score)}</span></th>)}<th scope="col">{t('الحالية', 'Current')}</th><th scope="col">{t('النهائية', 'Final')}</th></tr></thead>
                  <tbody>{visible.map((s) => <tr key={s.id}><th scope="row" style={{ background: 'none', color: 'inherit' }}>{s.name}<br /><span className="muted small num">{s.student_number}</span></th>{assessments.map((a) => { const g = s.scores[a.id]; return <td key={a.id} className="num">{g ? <Link to={`/app/grading/${g.id}`}>{num(g.score)}{!g.published && '*'}</Link> : <span className="muted">—</span>}</td> })}<td className="num"><strong>{pct(s.current)}</strong></td><td className="num">{num(s.final_score)}</td></tr>)}</tbody>
                </table>
              </div>
            )}</PagedList>
          </Panel>
          {asking && <Confirm title={t('اعتماد العلامات النهائية؟', 'Finalise grades?')} text={t('تدخل العلامات في كشوف الطلبة ومعدلاتهم، ويُغلق المساق لهم. لا يمكن التراجع من هنا.', 'Grades enter student transcripts and GPAs, and the course closes for them. This cannot be undone here.')} action={t('اعتماد', 'Finalise')} busy={busy} onClose={() => setAsking(false)} onConfirm={async () => { const r = await finalize({ id: section.id }); setAsking(false); if (r.ok) query.reload() }} />}
        </div>
      )}
    </Load>
  )
}
