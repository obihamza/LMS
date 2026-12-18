import { apiBase } from '../../../services/api.js'
import { Paperclip } from '@phosphor-icons/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAction } from '../../../hooks/useApi.js'
import { assessmentsApi } from '../assessmentsSlice.js'
import { toFormData } from '../../../services/api.js'
import { acceptOf, allowedTypes, fileTypeNames } from '../../../utils/fileTypes.js'
import { useI18n } from '../../../utils/i18n.js'
import { Button, Confirm, Field, Note, Panel } from '../../../components/ui/ui.jsx'

const LIMIT = 20 * 1024 * 1024

/** Written work. Text and file are saved as a draft while the student works, then handed in together. */
export function SubmitForm({ assessment, draft, returned, window, onDone }) {
  const { t, num, time } = useI18n()
  const types = allowedTypes(assessment)
  const [body, setBody] = useState(draft?.body ?? returned?.body ?? '')
  const [file, setFile] = useState(draft?.file_name ? { id: draft.id, name: draft.file_name } : null)
  const [savedAt, setSavedAt] = useState(draft?.updated_at ?? null)
  const [state, setState] = useState('idle')
  const [errors, setErrors] = useState({})
  const [problem, setProblem] = useState(null)
  const [asking, setAsking] = useState(false)
  const [stillOpen] = useState(() => assessment.allow_late || new Date(assessment.due_at) > new Date())
  const [saveDraft] = useAction(assessmentsApi, 'draft')
  const [submit, busy] = useAction(assessmentsApi, 'submit')
  const latest = useRef(body)
  const timer = useRef(null)
  const queue = useRef(Promise.resolve())

  // Saves run one after another, so an older text can never overwrite a newer one.
  const save = useCallback((extra = {}) => {
    clearTimeout(timer.current)
    timer.current = null
    setState('saving')
    queue.current = queue.current.then(async () => {
      const store = (more) => saveDraft({ id: assessment.id, body: toFormData({ body: latest.current, ...more }) }, { quiet: true })
      let result = await store(extra)
      // A refused file must not take the text down with it.
      const refused = result.errors?.file
      if (refused) result = await store()
      setState(result.ok ? 'saved' : 'failed')
      if (result.ok) {
        const saved = result.data.draft
        setSavedAt(saved?.updated_at ?? null)
        setFile(saved?.file_name ? { id: saved.id, name: saved.file_name } : null)
      }
      setProblem(result.status === 422 ? result.message : null)
      setErrors({ ...result.errors, ...(refused && { file: refused }) })
      return result
    })
    return queue.current
  }, [saveDraft, assessment.id])

  // Leaving the page within the short delay still keeps the last words.
  useEffect(() => () => {
    if (timer.current) save()
  }, [save])

  const write = (value) => {
    setBody(value)
    latest.current = value
    setState('typing')
    clearTimeout(timer.current)
    timer.current = setTimeout(save, 1200)
  }
  const pick = (event) => {
    const chosen = event.target.files[0]
    event.target.value = ''
    if (!chosen) return
    if (chosen.size > LIMIT) setErrors({ file: t('حجم الملف أكبر من 20 ميجابايت.', 'The file is larger than 20 MB.') })
    else save({ file: chosen })
  }
  const send = async () => {
    clearTimeout(timer.current)
    timer.current = null
    await queue.current
    const result = await submit({ id: assessment.id, body: toFormData({ body: latest.current }) })
    setAsking(false)
    if (result.ok) onDone()
    else setErrors(result.errors)
  }

  const status = {
    idle: savedAt ? t(`مسودة محفوظة، آخر تعديل ${time(savedAt)}`, `Draft saved, last edited ${time(savedAt)}`) : t('تُحفظ كتابتك تلقائياً كمسودة لا يراها المدرّس.', 'Your work is saved as a draft that your instructor cannot see.'),
    typing: t('تغييرات لم تُحفظ بعد', 'Unsaved changes'),
    saving: t('جار الحفظ', 'Saving'),
    saved: savedAt ? t(`حُفظت المسودة ${time(savedAt)}`, `Draft saved ${time(savedAt)}`) : t('المسودة فارغة', 'The draft is empty'),
    failed: problem ?? t('لم تُحفظ المسودة. تحقق من الاتصال قبل إغلاق الصفحة.', 'The draft was not saved. Check your connection before closing this page.'),
  }
  const attemptsLeft = assessment.max_attempts - window.used - 1
  // Another attempt only helps while the work itself is still open.
  const again = stillOpen ? attemptsLeft : 0
  return (
    <Panel title={returned ? t('النسخة المعدلة', 'Revised version') : window.used > 0 ? t('محاولة أخرى', 'Another attempt') : t('تسليم الحل', 'Submit your work')}>
      <form className="stack" onSubmit={(event) => { event.preventDefault(); setAsking(true) }}>
        {window.late && !returned && <Note tone="warn">{assessment.late_penalty > 0 ? t(`انتهى الموعد. يُقبل حلك متأخراً بخصم ${num(assessment.late_penalty)}%.`, `The deadline has passed. Late work is accepted with ${assessment.late_penalty}% off.`) : t('انتهى الموعد. يُقبل حلك متأخراً.', 'The deadline has passed. Late work is accepted.')}</Note>}
        <Field label={t('نص الحل', 'Your answer')} as="textarea" rows={9} maxLength={20000} value={body} error={errors.body} onChange={(event) => write(event.target.value)} />
        {file ? (
          <div className="field">
            <span className="field-label">{t('الملف المرفق', 'Attachment')}</span>
            <div className="attached"><Paperclip size={18} aria-hidden /><a href={`${apiBase}/submissions/${file.id}/file`}>{file.name}</a><Button small disabled={state === 'saving'} onClick={() => save({ remove_file: 1 })}>{t('إزالة', 'Remove')}</Button></div>
          </div>
        ) : types.length > 0 && (
          <Field label={t('ملف مرفق', 'Attachment')} type="file" disabled={state === 'saving'} accept={acceptOf(types)} error={errors.file} onChange={pick} hint={t(`${types.map((type) => fileTypeNames(t)[type]).join('، ')}. حتى 20 ميجابايت.`, `${types.map((type) => fileTypeNames(t)[type]).join(', ')}. Up to 20 MB.`)} />
        )}
        <div className="row between">
          <p className={`small ${state === 'failed' ? 'field-error' : 'muted'}`} role="status">{status[state]}</p>
          <Button variant="primary" type="submit" disabled={state === 'saving' || (!body.trim() && !file)}>{t('تسليم', 'Submit')}</Button>
        </div>
      </form>
      {asking && <Confirm tone="primary" title={t('تسليم الحل الآن؟', 'Submit now?')} text={again > 0 ? t(`المحاولات المتبقية بعدها: ${num(again)}.`, `Attempts left after this one: ${again}.`) : t('لا يمكن التعديل بعد التسليم إلا إذا أعاده المدرّس.', 'You cannot change it afterwards unless your instructor sends it back.')} action={t('تأكيد التسليم', 'Submit')} busy={busy} onClose={() => setAsking(false)} onConfirm={send} />}
    </Panel>
  )
}
