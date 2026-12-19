import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { QuestionEditor } from '../../exams/components/QuestionEditor.jsx'
import { Button, Check, Empty, Field, Load, Note, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { assessmentsApi } from '../../assignments/assessmentsSlice.js'
import { assistantApi } from '../../assistant/assistantSlice.js'
import { coursesApi } from '../../courses/coursesSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { problemIn, toPayload, withKeys } from '../../exams/utils/questions.js'

/** Saves reviewed drafts to a new quiz or appends them to an existing draft quiz. */
function SaveDrafts({ section, questions, onInvalid }) {
  const { courseLabel, t, num } = useI18n()
  const navigate = useNavigate()
  const quizzes = section.assessments.filter((a) => a.type === 'quiz' && a.status === 'draft')
  const [target, setTarget] = useState('')
  const existing = useQuery(assessmentsApi, 'detail', target || false)
  const [create, creating] = useAction(assessmentsApi, 'create')
  const [save, saving] = useAction(assessmentsApi, 'questions')
  const submit = async () => {
    if (questions.some((q) => problemIn(q, t))) return onInvalid()
    let id = target
    let before = []
    if (id) before = toPayload(existing.data.questions)
    else {
      const points = questions.reduce((sum, q) => sum + (Number(q.points) || 1), 0)
      const due = new Date(Date.now() + 7 * 86400000)
      const r = await create({ id: section.id, body: { title: t('كويز جديد', 'New quiz'), type: 'quiz', weight: 5, max_score: points, due_at: due.toISOString(), duration_minutes: 20, max_attempts: 1 } }, { quiet: true })
      if (!r.ok) return undefined
      id = r.data.assessment.id
    }
    const r = await save({ id, body: { questions: [...before, ...toPayload(questions)] } })
    if (r.ok) navigate(`/app/assessments/${id}/questions`)
    return undefined
  }
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <Field label={t('أضفها إلى', 'Add to')} value={target} onChange={(e) => setTarget(e.target.value)}><option value="">{t('كويز جديد (مسودة)', 'A new draft quiz')}</option>{quizzes.map((q) => <option key={q.id} value={q.id}>{courseLabel(q.title)}</option>)}</Field>
      <Button variant="primary" busy={creating || saving || (target && !existing.data)} disabled={!questions.length} onClick={submit}>{t(`اعتماد ${num(questions.length)} أسئلة`, `Approve ${questions.length} questions`)}</Button>
    </div>
  )
}

function Generator({ sectionId }) {
  const { courseLabel, t } = useI18n()
  const query = useQuery(coursesApi, 'detail', sectionId)
  const form = useForm({ count: 5, type: 'mixed', difficulty: 'medium' })
  const [modules, setModules] = useState([])
  const [drafts, setDrafts] = useState(null)
  const [demo, setDemo] = useState(false)
  const [checked, setChecked] = useState(false)
  const [draft, busy] = useAction(assistantApi, 'draft')
  const submit = async (e) => {
    e.preventDefault()
    const r = await draft({ id: sectionId, body: { ...form.values, module_ids: modules } })
    if (!r.ok) return
    setDrafts(withKeys(r.data.output.questions.map((q) => ({ ...q, points: 1, source: 'generated' }))))
    setDemo(r.data.demo)
    setChecked(false)
  }
  return (
    <Load query={query}>
      {(section) => (
        <div className="stack">
          <Panel>
            <form className="stack" onSubmit={submit}>
              <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="field-label" style={{ marginBottom: 8 }}>{t('الوحدات المشمولة', 'Modules to cover')}</legend><div className="stack" style={{ gap: 8 }}>{section.modules.map((m) => <Check key={m.id} label={courseLabel(m.title)} checked={modules.includes(m.id)} onChange={(e) => setModules((list) => (e.target.checked ? [...list, m.id] : list.filter((x) => x !== m.id)))} />)}{section.modules.length === 0 && <p className="muted">{t('لا محتوى في هذه الشعبة بعد.', 'This section has no content yet.')}</p>}</div></fieldset>
              <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))' }}>
                <Field label={t('عدد الأسئلة', 'Number of questions')} type="number" min="1" max="15" required {...form.bind('count')} />
                <Field label={t('النوع', 'Type')} {...form.bind('type')}><option value="mixed">{t('منوّع', 'Mixed')}</option><option value="choice">{t('اختيار من متعدد', 'Multiple choice')}</option><option value="true_false">{t('صواب أو خطأ', 'True or false')}</option><option value="short">{t('إجابة قصيرة', 'Short answer')}</option></Field>
                <Field label={t('المستوى', 'Difficulty')} {...form.bind('difficulty')}><option value="easy">{t('سهل', 'Easy')}</option><option value="medium">{t('متوسط', 'Medium')}</option><option value="hard">{t('صعب', 'Hard')}</option></Field>
              </div>
              <div><Button variant="primary" type="submit" busy={busy} disabled={!modules.length}>{busy ? t('جار التحضير', 'Preparing') : drafts ? t('توليد من جديد', 'Generate again') : t('توليد الأسئلة', 'Generate questions')}</Button></div>
            </form>
          </Panel>
          {drafts && demo && <Note>{t('خدمة التوليد غير مفعّلة على هذا الخادم، لذلك صيغت الأسئلة من ملخصات الدروس بقوالب ثابتة، ولا يؤثر المستوى عليها.', 'The generation service is not enabled on this server, so questions were built from lesson summaries with fixed templates. Difficulty has no effect.')}</Note>}
          {drafts && <Panel title={t('مسودات للمراجعة', 'Drafts to review')} flush>{drafts.length === 0 ? <Empty title={t('لا يكفي محتوى القراءة لصياغة أسئلة', 'Not enough reading content')} /> : <QuestionEditor questions={drafts} onChange={setDrafts} showProblems={checked} />}</Panel>}
          {drafts?.length > 0 && <Panel><SaveDrafts section={section} questions={drafts} onInvalid={() => setChecked(true)} /></Panel>}
        </div>
      )}
    </Load>
  )
}

export function QuestionGeneratorPage() {
  const { t, name, num } = useI18n()
  const [params, setParams] = useSearchParams()
  const query = useQuery(coursesApi, 'list')
  return (
    <>
      <PageHead title={t('مولّد الأسئلة', 'Question generator')} text={t('يصيغ أسئلة من محتوى شعبتك. راجعها وعدّلها قبل أن تعتمدها.', 'Drafts questions from your section content. Review and edit them before approval.')} />
      <Load query={query}>
        {({ current }) => {
          const sections = current.filter((s) => s.term.is_current)
          const chosen = params.get('section') ?? (sections[0] && String(sections[0].id))
          if (!chosen) return <Panel><Empty title={t('لا شعب مسندة إليك هذا الفصل', 'No sections assigned this term')} /></Panel>
          return <><div className="filters"><select className="input" aria-label={t('الشعبة', 'Section')} value={chosen} onChange={(e) => setParams({ section: e.target.value })}>{sections.map((s) => <option key={s.id} value={s.id}>{name(s.course)} ({num(s.number)})</option>)}</select></div><Generator key={chosen} sectionId={chosen} /></>
        }}
      </Load>
    </>
  )
}
