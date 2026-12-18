import { useState } from 'react'
import { useForm } from '../../../hooks/useApi.js'
import { fromInput, toInput } from '../../../utils/dates.js'
import { allFileTypes, allowedTypes, fileTypeNames } from '../../../utils/fileTypes.js'
import { useI18n } from '../../../utils/i18n.js'
import { assessmentType } from '../../../utils/labels.js'
import { Button, Check, Field } from '../../../components/ui/ui.jsx'

const blank = { title: '', type: 'assignment', instructions: '', weight: 10, max_score: 100, opens_at: '', due_at: '', duration_minutes: '', room: '', allow_late: false, late_penalty: 0, max_attempts: 1 }

/** One form for assignments, projects, quizzes and exams. Fields follow the chosen type. */
export function AssessmentForm({ assessment, busy, onSubmit, onCancel, saveLabel }) {
  const { t, num } = useI18n()
  const form = useForm(assessment ? { ...assessment, opens_at: toInput(assessment.opens_at), due_at: toInput(assessment.due_at) } : blank)
  const [rubric, setRubric] = useState(() => (assessment?.rubric ?? []).map((r, i) => ({ ...r, key: i })))
  const [types, setTypes] = useState(() => allowedTypes(assessment))
  const { type } = form.values
  const written = type === 'assignment' || type === 'project'
  const total = rubric.reduce((sum, r) => sum + (Number(r.max) || 0), 0)
  const mismatch = written && rubric.length > 0 && total !== Number(form.values.max_score)
  const submit = async (event) => {
    event.preventDefault()
    const v = form.values
    const errors = await onSubmit({
      ...v, opens_at: fromInput(v.opens_at), due_at: fromInput(v.due_at), duration_minutes: written ? null : v.duration_minutes || null, room: type === 'exam' ? v.room : null,
      allow_late: written && Boolean(v.allow_late), late_penalty: written && v.allow_late ? Number(v.late_penalty) || 0 : 0, max_attempts: type === 'exam' ? 1 : v.max_attempts,
      file_types: written && types.length < allFileTypes.length ? types : null,
      rubric: written && rubric.length ? rubric.map((r) => ({ name: r.name, max: Number(r.max) })) : null,
    })
    if (errors) form.setErrors(errors)
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-grid">
        <Field className="wide" label={t('العنوان', 'Title')} required maxLength={190} {...form.bind('title')} />
        <Field label={t('النوع', 'Type')} {...form.bind('type')}>{Object.entries(assessmentType(t)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
        <Field label={t('الوزن من علامة المساق (%)', 'Weight in the course (%)')} type="number" min="0" max="100" step="0.5" required {...form.bind('weight')} />
        <Field label={t('العلامة القصوى', 'Maximum score')} type="number" min="1" max="1000" required {...form.bind('max_score')} />
        {type !== 'exam' && <Field label={t('عدد المحاولات', 'Attempts allowed')} type="number" min="1" max="10" required {...form.bind('max_attempts')} />}
        {type !== 'exam' && <Field label={t('يفتح في (اختياري)', 'Opens (optional)')} type="datetime-local" {...form.bind('opens_at')} />}
        <Field label={type === 'exam' ? t('موعد الامتحان', 'Exam date') : t('آخر موعد', 'Deadline')} type="datetime-local" required {...form.bind('due_at')} />
        {!written && <Field label={t('المدة بالدقائق', 'Duration (minutes)')} type="number" min="1" max="600" {...form.bind('duration_minutes')} />}
        {type === 'exam' && <Field label={t('القاعة', 'Room')} maxLength={60} {...form.bind('room')} />}
        <Field className="wide" label={t('التعليمات', 'Instructions')} as="textarea" maxLength={10000} {...form.bind('instructions')} />
      </div>
      {written && (
        <>
          <Check label={t('قبول التسليم المتأخر', 'Accept late work')} checked={Boolean(form.values.allow_late)} onChange={form.bind('allow_late').onChange} />
          {form.values.allow_late && <Field label={t('نسبة الخصم المعلنة (%)', 'Announced deduction (%)')} hint={t('تظهر للطالب، ويطبقها المدرّس عند التصحيح.', 'Shown to students and applied by you when grading.')} type="number" min="0" max="100" {...form.bind('late_penalty')} />}
          <fieldset className="choices">
            <legend className="field-label">{t('الملفات المقبولة', 'Accepted files')}</legend>
            {allFileTypes.map((key) => <Check key={key} label={fileTypeNames(t)[key]} checked={types.includes(key)} onChange={(e) => setTypes((list) => allFileTypes.filter((x) => (x === key ? e.target.checked : list.includes(x))))} />)}
            {types.length === 0 && <p className="field-hint">{t('دون ملفات: يسلّم الطالب نصاً فقط.', 'No files: students hand in text only.')}</p>}
          </fieldset>
          <div className="stack" style={{ gap: 8 }}>
            <div className="row between"><span className="field-label">{t('معايير التصحيح', 'Grading criteria')}</span>{rubric.length > 0 && <span className={mismatch ? 'field-error' : 'muted small'}>{t(`المجموع ${num(total)} من ${num(form.values.max_score)}`, `Total ${total} of ${form.values.max_score}`)}</span>}</div>
            {rubric.map((r) => (
              <div key={r.key} className="row" style={{ flexWrap: 'nowrap' }}>
                <input className="input" required maxLength={120} aria-label={t('اسم المعيار', 'Criterion')} value={r.name} onChange={(e) => setRubric((list) => list.map((x) => (x.key === r.key ? { ...x, name: e.target.value } : x)))} />
                <input className="input narrow" required type="number" min="1" aria-label={t('علامة المعيار', 'Criterion score')} value={r.max} onChange={(e) => setRubric((list) => list.map((x) => (x.key === r.key ? { ...x, max: e.target.value } : x)))} />
                <Button small onClick={() => setRubric((list) => list.filter((x) => x.key !== r.key))}>{t('حذف', 'Remove')}</Button>
              </div>
            ))}
            <div><Button small disabled={rubric.length >= 10} onClick={() => setRubric((list) => [...list, { key: Date.now(), name: '', max: 10 }])}>{t('إضافة معيار', 'Add criterion')}</Button></div>
          </div>
        </>
      )}
      <div className="modal-foot">{onCancel && <Button onClick={onCancel}>{t('إلغاء', 'Cancel')}</Button>}<Button variant="primary" type="submit" busy={busy} disabled={mismatch}>{saveLabel ?? t('حفظ', 'Save')}</Button></div>
    </form>
  )
}
