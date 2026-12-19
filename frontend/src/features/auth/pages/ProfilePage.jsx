import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useAction, useForm } from '../../../hooks/useApi.js'
import { PhotoForm } from '../../../components/common/PhotoForm.jsx'
import { Button, Field, PageHead, Panel } from '../../../components/ui/ui.jsx'
import { updateProfile } from '../authSlice.js'
import { communicationApi } from '../../notifications/communicationSlice.js'
import { toast } from '../../../store/uiSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { roleName } from '../../../utils/labels.js'
import { permissionNames } from '../../../utils/permissions.js'

function ContactForm({ user }) {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const form = useForm({ phone: user.phone ?? '', office: user.profile?.office ?? '', office_hours: user.profile?.office_hours ?? '', bio: user.profile?.bio ?? '' })
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    const result = await dispatch(updateProfile(form.values))
    setBusy(false)
    const ok = updateProfile.fulfilled.match(result)
    if (!ok) form.setErrors(result.payload.errors)
    dispatch(toast(ok ? { text: t('تم الحفظ.', 'Saved.') } : { text: result.payload.message, tone: 'bad' }))
  }
  return (
    <form className="stack" onSubmit={submit}>
      <Field label={t('رقم الهاتف', 'Phone')} type="tel" dir="ltr" maxLength={30} {...form.bind('phone')} />
      {user.role === 'instructor' && (
        <>
          <Field label={t('المكتب', 'Office')} maxLength={60} {...form.bind('office')} />
          <Field label={t('الساعات المكتبية', 'Office hours')} maxLength={120} {...form.bind('office_hours')} />
          <Field label={t('نبذة تظهر للطلبة', 'Bio shown to students')} as="textarea" maxLength={1500} {...form.bind('bio')} />
        </>
      )}
      <div><Button variant="primary" type="submit" busy={busy}>{t('حفظ', 'Save')}</Button></div>
    </form>
  )
}

function PasswordForm() {
  const { t } = useI18n()
  const empty = { current_password: '', password: '', password_confirmation: '' }
  const form = useForm(empty)
  const [save, busy] = useAction(communicationApi, 'password')
  const submit = async (event) => {
    event.preventDefault()
    const result = await save({ body: form.values })
    if (result.ok) form.setValues(empty)
    else form.setErrors(result.errors)
  }
  return (
    <form className="stack" onSubmit={submit}>
      <Field label={t('كلمة المرور الحالية', 'Current password')} type="password" autoComplete="current-password" dir="ltr" required {...form.bind('current_password')} />
      <Field label={t('كلمة المرور الجديدة', 'New password')} hint={t('8 خانات على الأقل، فيها حروف وأرقام.', 'At least 8 characters, with letters and numbers.')} type="password" autoComplete="new-password" dir="ltr" required {...form.bind('password')} />
      <Field label={t('تأكيد كلمة المرور الجديدة', 'Confirm new password')} type="password" autoComplete="new-password" dir="ltr" required {...form.bind('password_confirmation')} />
      <div><Button variant="primary" type="submit" busy={busy}>{t('تغيير كلمة المرور', 'Change password')}</Button></div>
    </form>
  )
}

export function ProfilePage() {
  const { t, name, num, rank } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const p = user.profile
  const gender = { female: t('أنثى', 'Female'), male: t('ذكر', 'Male') }
  const facts = [
    [t('الاسم', 'Name'), name(user)], [t('البريد', 'Email'), user.email], [t('نوع الحساب', 'Account'), roleName(t)[user.role]],
    p?.department && [t('القسم', 'Department'), name(p.department)], p?.department?.faculty && [t('الكلية', 'Faculty'), name(p.department.faculty)],
    p?.student_number && [t('الرقم الجامعي', 'Student number'), p.student_number], p?.level && [t('السنة الدراسية', 'Year'), num(p.level)],
    p?.gender && [t('الجنس', 'Gender'), gender[p.gender]], p?.rank && [t('الرتبة الأكاديمية', 'Academic rank'), rank(p)],
    user.role === 'admin' && [t('الصلاحيات', 'Permissions'), user.permissions.length ? <ul className="plain">{user.permissions.map((key) => <li key={key}>{permissionNames(t)[key][0]}</li>)}</ul> : t('لا صلاحيات بعد', 'None yet')],
  ].filter(Boolean)
  return (
    <>
      <PageHead title={t('الملف الشخصي', 'Profile')} />
      <div className="grid cols-2">
        <Panel title={t('البيانات الرسمية', 'Official record')} flush>
          <table className="table"><tbody>{facts.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>
          <p className="muted small panel-body">{t('لتصحيح هذه البيانات راجع مركز الحاسوب.', 'Contact the Computer Center to correct these details.')}</p>
        </Panel>
        <div className="stack">
          <Panel title={t('صورة الحساب', 'Profile photo')}><PhotoForm user={user} /></Panel>
          <Panel title={t('معلومات التواصل', 'Contact details')}><ContactForm user={user} /></Panel>
          <Panel title={t('كلمة المرور', 'Password')}><PasswordForm /></Panel>
        </div>
      </div>
    </>
  )
}
