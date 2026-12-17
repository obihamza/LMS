import { useState } from 'react'
import { useAction, useForm, useQuery } from '../../../hooks/useApi.js'
import { catalogApi } from '../catalogSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { Button, Field, Modal } from '../../../components/ui/ui.jsx'

/** Course record form. The caller supplies the endpoint pair and the statuses its role may set. */
export function CourseForm({ course, api, statuses, departments, pricing = false, defaultScale = [], onClose, onDone }) {
  const { t, name } = useI18n()
  const catalog = useQuery(catalogApi, 'list')
  const form = useForm({ code: '', name: '', name_en: '', description: '', description_en: '', credit_hours: 3, absence_limit: 15, prerequisite_id: '', department_id: '', status: Object.keys(statuses)[0], ...course })
  const [save, busy] = useAction(api, course ? 'updateCourse' : 'addCourse')
  const [scale, setScale] = useState(course?.grade_scale ?? defaultScale)
  const edit = (i, key, value) => setScale((list) => list.map((b, n) => (n === i ? { ...b, [key]: value } : b)))
  const submit = async (e) => {
    e.preventDefault()
    const r = await save({ id: course?.id, body: { ...form.values, prerequisite_id: form.values.prerequisite_id || null, ...(pricing ? { price: form.values.price || null, grade_scale: scale } : { absence_limit: undefined, grade_scale: undefined }) } })
    if (r.ok) onDone()
    else form.setErrors(r.errors)
  }
  return (
    <Modal wide title={course ? t('تعديل المساق', 'Edit course') : t('مساق جديد', 'New course')} onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label={t('الاسم بالعربية', 'Arabic name')} required maxLength={150} {...form.bind('name')} /><Field label={t('الاسم بالإنجليزية', 'English name')} dir="ltr" required maxLength={150} {...form.bind('name_en')} />
          <Field label={t('رمز المساق', 'Course code')} dir="ltr" required maxLength={20} {...form.bind('code')} /><Field label={t('الساعات المعتمدة', 'Credit hours')} type="number" min="1" max="6" required {...form.bind('credit_hours')} />
          {departments && <Field label={t('القسم', 'Department')} required {...form.bind('department_id')}><option value="">{t('اختر القسم', 'Choose a department')}</option>{departments.map((f) => <optgroup key={f.id} label={name(f)}>{f.departments.map((d) => <option key={d.id} value={d.id}>{name(d)}</option>)}</optgroup>)}</Field>}
          <Field label={t('المتطلب السابق', 'Prerequisite')} {...form.bind('prerequisite_id')}><option value="">{t('لا يوجد', 'None')}</option>{catalog.data?.courses.filter((c) => c.id !== course?.id).map((c) => <option key={c.id} value={c.id}>{c.code} {name(c)}</option>)}</Field>
          {pricing && <Field label={t('حد الغياب (%)', 'Absence limit (%)')} type="number" min="1" max="100" required hint={t('من اللقاءات المخططة للمساق.', 'Of the planned meetings of the course.')} {...form.bind('absence_limit')} />}
          {pricing && <Field label={t('رسوم المساق', 'Course fee')} type="number" min="0" max="9999" step="0.01" hint={t('اتركها فارغة ليبقى المساق مجانياً. لا أثر لها ما دام الدفع متوقفاً.', 'Leave empty to keep the course free. No effect while payments are off.')} {...form.bind('price')} />}
          <Field label={t('الحالة', 'Status')} {...form.bind('status')}>{Object.entries(statuses).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Field>
          <Field className="wide" label={t('الوصف', 'Description')} as="textarea" required maxLength={3000} {...form.bind('description')} />
          <Field className="wide" label={t('الوصف بالإنجليزية (اختياري)', 'English description (optional)')} as="textarea" dir="ltr" maxLength={3000} {...form.bind('description_en')} />
        </div>
        {pricing && (
          <details className="data">
            <summary>{t('سلم العلامات', 'Grade scale')}</summary>
            <p className="field-hint">{t('تغيير السلم يعيد حساب رموز هذا المساق ونقاطه في كل الكشوف، ومنها الفصول السابقة.', 'A change recalculates this course’s letters and points in every transcript, past terms included.')}</p>
            {Object.keys(form.errors).some((k) => k.startsWith('grade_scale')) && <p className="field-error">{t('تأكد من أن الرموز والحدود غير مكررة وأن النقاط بين 0 و4.', 'Letters and limits must be unique, and points between 0 and 4.')}</p>}
            <div className="scale-grid">{scale.map((b, i) => (
              <div key={i}>
                <input className="input" dir="ltr" aria-label={t('الرمز', 'Letter')} maxLength={3} required value={b.letter} onChange={(e) => edit(i, 'letter', e.target.value)} />
                <label><span>{t('من', 'From')}</span><input className="input num" type="number" min="0" max="100" required value={b.min} onChange={(e) => edit(i, 'min', e.target.value)} /></label>
                <label><span>{t('النقاط', 'Points')}</span><input className="input num" type="number" min="0" max="4" step="0.1" required value={b.points} onChange={(e) => edit(i, 'points', e.target.value)} /></label>
              </div>
            ))}</div>
          </details>
        )}
        <div className="modal-foot"><Button onClick={onClose}>{t('إلغاء', 'Cancel')}</Button><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
      </form>
    </Modal>
  )
}
