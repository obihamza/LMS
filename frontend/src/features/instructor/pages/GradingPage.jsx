import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAction, useQuery } from '../../../hooks/useApi.js'
import { PagedList, Avatar, Button, Confirm, Load, PageHead, Panel, Status, Table } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'

/** Grouped by assessment, because grading one piece of work in a row is faster and fairer. */
export function GradingPage() {
  const { courseLabel, t, name, num, ago } = useI18n()
  const query = useQuery(assessmentsApi, 'queue')
  const [filter, setFilter] = useState(null)
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState(null)
  const [publish, busy] = useAction(assessmentsApi, 'publishGrades')
  return (
    <>
      <PageHead title={t('التصحيح', 'Grading')} text={t('اختر عملاً وصحّحه دفعة واحدة، أو ابدأ بالأقدم.', 'Pick one assessment and grade it in a row, or start with the oldest.')} />
      <Load query={query}>
        {({ submissions, unpublished }) => {
          const works = Object.values(Object.groupBy(submissions, (s) => s.assessment.id)).map((rows) => ({ ...rows[0].assessment, waiting: rows.length, first: rows[0] }))
          const chosen = works.some((w) => w.id === filter) ? filter : null
          const rows = submissions.filter((s) => (!chosen || s.assessment.id === chosen) && s.student.name.includes(search.trim()))
          return (
            <div className="stack">
              {unpublished.length > 0 && (
                <Panel title={t('علامات جاهزة لم تُنشر', 'Grades ready to publish')} flush>
                  <PagedList items={unpublished}>{(visible) => <ul className="list">{visible.map((a) => <li key={a.id}><div className="grow"><Link className="title" to={`/app/assessments/${a.id}/submissions`}>{courseLabel(a.title)}</Link><p className="meta">{name(a.section.course)} · {t(`علامات جاهزة: ${num(a.ready)}`, `${a.ready} ready`)}</p></div><Button small onClick={() => setTarget(a)}>{t('نشر', 'Publish')}</Button></li>)}</ul>}</PagedList>
                </Panel>
              )}
              {works.length > 0 && (
                <ul className="work-cards">
                  {works.map((w) => (
                    <li key={w.id} className={chosen === w.id ? 'active' : ''}>
                      <button type="button" aria-pressed={chosen === w.id} onClick={() => setFilter(chosen === w.id ? null : w.id)}>
                        <span className="num">{num(w.waiting)}</span><strong>{courseLabel(w.title)}</strong><small>{assessmentType(t)[w.type]} · {name(w.section.course)}</small><small>{t('الأقدم', 'Oldest')} {ago(w.first.submitted_at)}</small>
                      </button>
                      <Button small variant="primary" to={`/app/grading/${w.first.id}`}>{t('ابدأ التصحيح', 'Start grading')}</Button>
                    </li>
                  ))}
                </ul>
              )}
              <Panel title={chosen ? courseLabel(works.find((w) => w.id === chosen)?.title) : t('كل التسليمات', 'All submissions')} action={submissions.length > 0 && <input className="input" type="search" aria-label={t('بحث عن طالب', 'Search students')} placeholder={t('اسم الطالب', 'Student name')} value={search} onChange={(e) => setSearch(e.target.value)} />} flush>
                <Table rows={rows} empty={submissions.length ? t('لا نتائج', 'No matches') : t('لا شيء ينتظر التصحيح', 'Nothing to grade')} columns={[
                  { key: 'student', label: t('الطالب', 'Student'), render: (s) => <div className="person-cell"><Avatar name={s.student.name} photo={s.student.photo} /><Link to={`/app/sections/${s.assessment.section_id}/students/${s.student.id}`}>{s.student.name}</Link></div> },
                  ...(chosen ? [] : [{ key: 'work', label: t('العمل', 'Assessment'), render: (s) => <>{courseLabel(s.assessment.title)}<br /><span className="muted small">{name(s.assessment.section.course)}</span></> }]),
                  { key: 'at', label: t('وصل', 'Received'), render: (s) => ago(s.submitted_at) },
                  { key: 'notes', label: t('ملاحظة', 'Note'), render: (s) => (s.attempt > 1 || s.is_late) && <>{s.attempt > 1 && <Status value={[t(`نسخة ${num(s.attempt)}`, `Version ${s.attempt}`), 'info']} />} {s.is_late && <Status value={[t('متأخر', 'Late'), 'warn']} />}</> },
                  { key: 'go', label: '', render: (s) => <Button small to={`/app/grading/${s.id}`}>{t('صحّح', 'Grade')}</Button> },
                ]} />
              </Panel>
              {target && <Confirm tone="primary" title={t('نشر العلامات؟', 'Publish grades?')} text={t('يرى كل طالب علامته وملاحظاتك ويصله إشعار.', 'Each student sees their grade and feedback and is notified.')} action={t('نشر', 'Publish')} busy={busy} onClose={() => setTarget(null)} onConfirm={async () => { await publish({ id: target.id }); setTarget(null); query.reload() }} />}
            </div>
          )
        }}
      </Load>
    </>
  )
}
