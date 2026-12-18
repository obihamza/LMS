import { ArrowDown, ArrowUp, Plus, Trash } from '@phosphor-icons/react'
import { useI18n } from '../../../utils/i18n.js'
import { blankQuestion, problemIn } from '../utils/questions.js'
import { Button, Field, IconButton } from '../../../components/ui/ui.jsx'

export function QuestionEditor({ questions, onChange, locked, showProblems }) {
  const { t, num } = useI18n()
  const types = { choice: t('اختيار من متعدد', 'Multiple choice'), true_false: t('صواب أو خطأ', 'True or false'), short: t('إجابة قصيرة', 'Short answer') }
  const patch = (key, change) => onChange(questions.map((q) => (q.key === key ? { ...q, ...change } : q)))
  const move = (index, step) => {
    const next = [...questions]
    ;[next[index], next[index + step]] = [next[index + step], next[index]]
    onChange(next)
  }
  const setType = (q, type) => patch(q.key, { type, correct_answer: '', options: type === 'true_false' ? [t('صواب', 'True'), t('خطأ', 'False')] : type === 'choice' ? ['', '', '', ''] : [] })
  const setOption = (q, i, value) => patch(q.key, { options: q.options.map((o, n) => (n === i ? value : o)), ...(q.correct_answer === q.options[i] && { correct_answer: value }) })

  return (
    <fieldset disabled={locked} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
      {questions.map((q, index) => {
        const problem = showProblems && problemIn(q, t)
        return (
          <div key={q.key} className="editor-item">
            <div className="row between">
              <strong>{t('السؤال', 'Question')} {num(index + 1)}</strong>
              <div className="row" style={{ gap: 2 }}>
                <IconButton label={t('تحريك لأعلى', 'Move up')} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={17} /></IconButton>
                <IconButton label={t('تحريك لأسفل', 'Move down')} disabled={index === questions.length - 1} onClick={() => move(index, 1)}><ArrowDown size={17} /></IconButton>
                <IconButton label={t('حذف السؤال', 'Delete question')} onClick={() => onChange(questions.filter((x) => x.key !== q.key))}><Trash size={17} /></IconButton>
              </div>
            </div>
            <div className="form-grid">
              <Field label={t('النوع', 'Type')} value={q.type} onChange={(e) => setType(q, e.target.value)}>{Object.entries(types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
              <Field label={t('النقاط', 'Points')} type="number" min="0.5" max="100" step="0.5" value={q.points} onChange={(e) => patch(q.key, { points: e.target.value })} />
              <Field className="wide" label={t('نص السؤال', 'Question')} as="textarea" rows={2} value={q.body} onChange={(e) => patch(q.key, { body: e.target.value })} />
            </div>
            {q.type === 'short' ? (
              <Field label={t('الإجابة النموذجية', 'Model answer')} hint={t('يصحح المدرّس هذا النوع يدوياً.', 'You grade this type yourself.')} as="textarea" rows={2} value={q.correct_answer} onChange={(e) => patch(q.key, { correct_answer: e.target.value })} />
            ) : (
              <div className="stack" style={{ gap: 8 }} role="radiogroup" aria-label={t('الخيارات، حدد الصحيح منها', 'Options, mark the correct one')}>
                <span className="field-label">{t('الخيارات (حدد الصحيح)', 'Options (mark the correct one)')}</span>
                {q.options.map((o, i) => (
                  <div key={i} className="row" style={{ flexWrap: 'nowrap' }}>
                    <input type="radio" name={`key-${q.key}`} aria-label={t(`الخيار ${i + 1} هو الصحيح`, `Option ${i + 1} is correct`)} checked={Boolean(o) && q.correct_answer === o} disabled={!o.trim()} onChange={() => patch(q.key, { correct_answer: o })} />
                    <input className="input" aria-label={t(`نص الخيار ${i + 1}`, `Option ${i + 1}`)} value={o} onChange={(e) => setOption(q, i, e.target.value)} />
                  </div>
                ))}
              </div>
            )}
            <Field label={t('شرح يظهر بعد انتهاء الموعد (اختياري)', 'Explanation shown after the deadline (optional)')} value={q.explanation ?? ''} onChange={(e) => patch(q.key, { explanation: e.target.value })} />
            {problem && <p className="field-error" role="alert">{problem}</p>}
          </div>
        )
      })}
      {!locked && <div className="panel-body"><Button onClick={() => onChange([...questions, blankQuestion()])}><Plus size={16} aria-hidden />{t('إضافة سؤال', 'Add question')}</Button></div>}
    </fieldset>
  )
}
