import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '../../../../hooks/useApi.js'
import { PagedList, Avatar, Button, Load, Panel, Status, Table } from '../../../../components/ui/ui.jsx'
import { instructorApi } from '../../instructorSlice.js'
import { useI18n } from '../../../../utils/i18n.js'
import { riskLevel, riskReason } from '../../../../utils/labels.js'
import { NotifyForm } from './NotifyForm.jsx'

export function StudentsTab({ section }) {
  const { t, num, pct, letter } = useI18n()
  const query = useQuery(instructorApi, 'students', section.id)
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('')
  const [target, setTarget] = useState(null)
  const [picked, setPicked] = useState([])
  const levels = riskLevel(t)
  return (
    <Load query={query}>
      {({ students }) => {
        const rows = students.filter((s) => (!level || s.risk.level === level) && `${s.name} ${s.student_number}`.includes(search.trim()))
        const chosen = students.filter((s) => picked.includes(s.id))
        return (
          <>
            <div className="filters"><input className="input grow" type="search" aria-label={t('بحث عن طالب', 'Search students')} placeholder={t('الاسم أو الرقم الجامعي', 'Name or student number')} value={search} onChange={(e) => setSearch(e.target.value)} /><select className="input" aria-label={t('الحالة', 'Status')} value={level} onChange={(e) => setLevel(e.target.value)}><option value="">{t('كل الطلبة', 'All students')}</option>{Object.entries(levels).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select><Button disabled={!chosen.length} onClick={() => setTarget(chosen)}>{chosen.length ? t(`إشعار للمختارين (${num(chosen.length)})`, `Notify selected (${chosen.length})`) : t('إشعار للمختارين', 'Notify selected')}</Button></div>
            <Panel flush>
              <PagedList items={rows} key={JSON.stringify([search, level])}>{(visible) => {
                const everyone = visible.length > 0 && visible.every((s) => picked.includes(s.id))
                return <Table paginate={false} rows={visible} empty={t('لا نتائج', 'No matches')} columns={[
                  { key: 'pick', label: <input type="checkbox" aria-label={t('اختيار كل الظاهرين', 'Select all shown')} checked={everyone} onChange={() => setPicked(everyone ? picked.filter((x) => !visible.some((s) => s.id === x)) : [...new Set([...picked, ...visible.map((s) => s.id)])])} />, render: (s) => <input type="checkbox" aria-label={s.name} checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} /> },
                  { key: 'name', label: t('الطالب', 'Student'), render: (s) => <div className="person-cell"><Avatar name={s.name} photo={s.photo} /><div><Link to={`/app/sections/${section.id}/students/${s.id}`}>{s.name}</Link><br /><span className="muted small num">{s.student_number}</span></div></div> }, { key: 'grade', label: t('العلامة', 'Grade'), num: true, render: (s) => <>{pct(s.grade)} {letter(s.letter)}</> },
                  { key: 'attendance', label: t('الحضور', 'Attendance'), num: true, render: (s) => pct(s.attendance?.rate) }, { key: 'progress', label: t('الدروس', 'Lessons'), num: true, render: (s) => pct(s.progress) }, { key: 'missing', label: t('لم تُسلم', 'Missing'), num: true, render: (s) => num(s.missing) },
                  { key: 'risk', label: t('المتابعة', 'Follow-up'), render: (s) => <><Status value={levels[s.risk.level]} />{s.risk.reasons.map((r) => <div key={r.code} className="muted small">{riskReason(t, r)}</div>)}</> },
                  { key: 'actions', label: '', render: (s) => <div className="row" style={{ flexWrap: 'nowrap' }}><Button small onClick={() => setTarget([s])}>{t('إشعار', 'Notify')}</Button><Button small to={`/app/messages/${s.id}`}>{t('رسالة', 'Message')}</Button></div> },
                ]} />
              }}</PagedList>
            </Panel>
            <p className="muted small" style={{ marginTop: 12 }}>{t('تعتمد المتابعة على العلامة الحالية والغياب والأعمال غير المسلمة فقط، وهي تنبيه وليست حكماً على الطالب.', 'Follow-up depends only on current grade, absences and missing work. It is a prompt, not a judgement.')}</p>
            {target && <NotifyForm section={section} students={target} onClose={() => setTarget(null)} onDone={() => { setTarget(null); setPicked([]) }} />}
          </>
        )
      }}
    </Load>
  )
}
