const uid = () => crypto.randomUUID()
export const withKeys = (questions) => questions.map((q) => ({ ...q, options: q.options ?? [], key: uid() }))
export const blankQuestion = () => ({ key: uid(), type: 'choice', body: '', options: ['', '', '', ''], correct_answer: '', explanation: '', points: 1, source: 'instructor' })
export const toPayload = (questions) => questions.map((q) => ({
  type: q.type, body: q.body, options: q.type === 'short' ? null : q.options.filter((o) => o.trim()), correct_answer: q.correct_answer, explanation: q.explanation || null, points: Number(q.points) || 1, source: q.source,
}))

/** Returns the first reason a question cannot be saved, or null. */
export function problemIn(q, t) {
  if (!q.body.trim()) return t('اكتب نص السؤال', 'Write the question')
  if (!q.correct_answer?.trim()) return q.type === 'short' ? t('اكتب الإجابة النموذجية', 'Write a model answer') : t('حدد الإجابة الصحيحة', 'Mark the correct answer')
  const options = q.options.map((o) => o.trim()).filter(Boolean)
  if (q.type !== 'short' && options.length < 2) return t('أضف خيارين على الأقل', 'Add at least two options')
  if (q.type !== 'short' && new Set(options.map((o) => o.toLowerCase())).size !== options.length) return t('الخيارات مكررة داخل السؤال نفسه', 'Options must be unique within this question')
  return null
}
