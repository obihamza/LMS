import { useAuthForm } from '../hooks/useAuthForm.js'
import { Link, useLocation } from 'react-router-dom'
import { login } from '../authSlice.js'
import { useI18n } from '../../../utils/i18n.js'
import { roleName } from '../../../utils/labels.js'
import { Button, Check, Field, Note } from '../../../components/ui/ui.jsx'

export function RolePick({ roles, value, onChange }) {
  const { t } = useI18n()
  return (
    <div className="field">
      <span id="role-label">{t('نوع الحساب', 'Account type')}</span>
      <fieldset className="role-pick" aria-labelledby="role-label">
        {roles.map((role) => <label key={role}><input className="sr-only" type="radio" name="role" checked={value === role} onChange={() => onChange(role)} />{roleName(t)[role]}</label>)}
      </fieldset>
    </div>
  )
}

export function SignInForm({ role, title, description }) {
  const { state } = useLocation()
  const { t } = useI18n()
  const { form, problem, busy, submit } = useAuthForm({ email: '', password: '', remember: false, role }, login)
  return (
    <form className="portal-form" onSubmit={submit} noValidate>
      <Link className="portal-back" to="/login" state={state}><span className="flip" aria-hidden>←</span> {t('تغيير نوع الحساب', 'Switch account type')}</Link>
      <header>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
      </header>
      {state?.expired && !problem && <Note tone="warn">{t('انتهت جلستك. سجّل الدخول لتكمل من حيث توقفت.', 'Your session ended. Sign in to continue where you left off.')}</Note>}
      {problem && <Note tone="bad">{problem}</Note>}
      <Field label={t('البريد الجامعي', 'University email')} type="email" autoComplete="username" dir="ltr" required {...form.bind('email')} />
      <Field label={t('كلمة المرور', 'Password')} type="password" autoComplete="current-password" dir="ltr" required {...form.bind('password')} />
      <Check label={t('أبقني مسجلاً على هذا الجهاز', 'Keep me signed in on this device')} checked={form.values.remember} onChange={form.bind('remember').onChange} />
      <Button variant="primary" type="submit" busy={busy}>{busy ? t('جار الدخول', 'Signing in') : t('دخول', 'Sign in')}</Button>
      <div className="auth-notes">
      {['student', 'instructor'].includes(role) && <p className="muted small">{t('ليس لديك حساب؟', 'No account yet?')} <Link to="/register" state={{ role }}>{t('أنشئ حساباً', 'Create one')}</Link></p>}
      <p className="muted small">{t('لاستعادة كلمة المرور راجع مركز الحاسوب.', 'To reset your password, contact the Computer Center.')}</p>
      </div>
    </form>
  )
}
