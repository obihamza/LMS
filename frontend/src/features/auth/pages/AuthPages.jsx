import { ArrowRight } from '@phosphor-icons/react'
import { useAuthForm } from '../hooks/useAuthForm.js'
import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useQuery } from '../../../hooks/useApi.js'
import { PhotoBand } from '../../../components/animations/PhotoBand.jsx'
import { RolePick, SignInForm } from '../components/SignIn.jsx'
import { Button, Field, Note } from '../../../components/ui/ui.jsx'
import { register } from '../authSlice.js'
import { catalogApi } from '../../courses/catalogSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { portalDestination } from '../../../routes/portalRoutes.js'
import { useTitle } from '../../../hooks/useTitle.js'

function portals(t) {
  return [
    { role: 'student', photo: 'study-group', label: t('الطالب', 'Student'), title: t('دخول الطالب', 'Student sign in'), description: t('تابع مساقاتك وواجباتك وعلاماتك.', 'Access your courses, assignments and grades.') },
    { role: 'instructor', photo: 'lecture-hall', label: t('المدرّس', 'Instructor'), title: t('دخول المدرّس', 'Instructor sign in'), description: t('أدر شعبك الدراسية وصحّح الواجبات.', 'Manage your sections and grade student work.') },
    { role: 'department_head', photo: 'library', label: t('رئيس القسم', 'Department Head'), title: t('دخول رئيس القسم', 'Department Head sign in'), description: t('راجع مقترحات المساقات والعبء التدريسي في قسمك.', 'Review course proposals and teaching loads in your department.') },
    { role: 'admin', photo: 'FIT', label: t('مركز الحاسوب', 'Computer Center'), title: t('دخول مركز الحاسوب', 'Computer Center sign in'), description: t('أدر حسابات الجامعة وسجلاتها الأكاديمية.', 'Manage university accounts and academic records.') },
  ]
}

export function LoginPage({ role }) {
  const { t } = useI18n()
  const { state } = useLocation()
  const user = useSelector((s) => s.auth.user)
  const options = portals(t)
  const current = options.find((item) => item.role === role)
  const title = current?.title ?? t('اختر بوابتك', 'Choose your portal')
  useTitle(title)
  if (user) return <Navigate to={portalDestination(user, state?.from)} replace />
  if (current) return (
    <div className="container portal-entry" key={role}>
      <div className="portal-photo"><img src={'/photos/' + current.photo + '.webp'} alt="" /></div>
      <SignInForm {...current} />
    </div>
  )
  return (
    <div className="container portal-picker">
      <h1>{title}</h1>
      <p className="muted">{t('اختر نوع حسابك لتسجيل الدخول.', 'Select your account type to sign in.')}</p>
      <nav aria-label={title}>
        {options.map((item) => (
          <Link key={item.role} to={'/login/' + item.role.replace('_', '-')} state={state}>
            <img src={'/photos/' + item.photo + '.webp'} alt="" />
            <span>{item.label}<ArrowRight className="flip" aria-hidden /></span>
          </Link>
        ))}
      </nav>
    </div>
  )
}

export function RegisterPage() {
  const { state } = useLocation()
  const { t, name } = useI18n()
  const user = useSelector((s) => s.auth.user)
  const departments = useQuery(catalogApi, 'departments')
  const { form, problem, busy, submit } = useAuthForm({ name: '', email: '', password: '', password_confirmation: '', role: state?.role === 'instructor' ? 'instructor' : 'student', department_id: '' }, register)
  const [done, setDone] = useState(null)
  useTitle(t('إنشاء حساب', 'Create account'))
  if (user) return <Navigate to="/app" replace />
  return (
    <div className="auth">
      <PhotoBand />
      {done ? (
        <div className="auth-form"><h1>{t('استلمنا طلبك', 'We have your request')}</h1><p>{done}</p><Button to="/">{t('الصفحة الرئيسية', 'Home page')}</Button></div>
      ) : (
        <form className="auth-form" noValidate onSubmit={async (event) => { const result = await submit(event); if (result && !result.user) setDone(result.message) }}>
          <h1>{t('إنشاء حساب', 'Create account')}</h1>
          {problem && <Note tone="bad">{problem}</Note>}
          <RolePick roles={['student', 'instructor']} value={form.values.role} onChange={(role) => form.set('role', role)} />
          {form.values.role === 'instructor' && <Note>{t('يراجع مركز الحاسوب حسابات المدرّسين قبل تفعيلها.', 'The Computer Center reviews instructor accounts before activating them.')}</Note>}
          <div className="auth-pair">
          <Field label={t('الاسم الكامل', 'Full name')} autoComplete="name" required {...form.bind('name')} />
          <Field label={t('البريد الإلكتروني', 'Email')} type="email" autoComplete="username" dir="ltr" required {...form.bind('email')} />
          <Field label={t('كلمة المرور', 'Password')} hint={t('8 خانات على الأقل، فيها حروف وأرقام.', 'At least 8 characters, with letters and numbers.')} type="password" autoComplete="new-password" dir="ltr" required {...form.bind('password')} />
          <Field label={t('تأكيد كلمة المرور', 'Confirm password')} type="password" autoComplete="new-password" dir="ltr" required {...form.bind('password_confirmation')} />
          <div className="wide">
          <Field label={t('القسم', 'Department')} required {...form.bind('department_id')}>
            <option value="">{t('اختر القسم', 'Choose a department')}</option>
            {departments.data?.faculties.map((f) => <optgroup key={f.id} label={name(f)}>{f.departments.map((d) => <option key={d.id} value={d.id}>{name(d)}</option>)}</optgroup>)}
          </Field>
          </div>
          </div>
          <Button variant="primary" type="submit" busy={busy}>{t('إنشاء الحساب', 'Create account')}</Button>
          <p className="muted small">{t('لديك حساب؟', 'Already registered?')} <Link to={'/login/' + form.values.role}>{t('سجّل الدخول', 'Sign in')}</Link></p>
        </form>
      )}
    </div>
  )
}
