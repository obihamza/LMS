import { Suspense, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { Button, Field, Note, PageHead, Panel } from './components/ui/ui.jsx'
import { Toasts } from './components/ui/Toasts.jsx'
import { loadSession, logIn, logOut } from './features/auth/authSlice.js'
import { setLanguage } from './store/uiSlice.js'
import { admin } from './routes/admin.js'
import { useI18n } from './utils/i18n.js'
import { mayOpen } from './utils/permissions.js'

function SignIn() {
  const { t } = useI18n()
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    setError(null)
    setBusy(true)
    const values = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await dispatch(logIn(values))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="day-one-login">
      <Panel title={t('دخول الإدارة', 'Computer Center sign-in')}>
        <form className="stack" onSubmit={submit}>
          <Field name="email" label={t('البريد الإلكتروني', 'Email')} type="email" autoComplete="username" required />
          <Field name="password" label={t('كلمة المرور', 'Password')} type="password" autoComplete="current-password" required />
          {error && <p role="alert">{error}</p>}
          <Button type="submit" variant="primary" busy={busy}>{t('دخول', 'Sign in')}</Button>
        </form>
      </Panel>
    </main>
  )
}

export default function App() {
  const dispatch = useDispatch()
  const { t, lang } = useI18n()
  const { user, checking, error } = useSelector((state) => state.auth)
  const [logoutError, setLogoutError] = useState(null)
  const [signingOut, setSigningOut] = useState(false)
  useEffect(() => { dispatch(loadSession()) }, [dispatch])
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  }, [lang])

  async function signOut() {
    setLogoutError(null)
    setSigningOut(true)
    try {
      await dispatch(logOut())
    } catch (failure) {
      setLogoutError(failure.message)
    } finally {
      setSigningOut(false)
    }
  }

  const labels = {
    '': t('لوحة الإدارة', 'Overview'),
    users: t('المستخدمون', 'Users'),
    structure: t('الهيكل الأكاديمي', 'Academic structure'),
    courses: t('المواد', 'Courses'),
    sections: t('الشعب والتسجيل', 'Sections and enrolment'),
  }
  const loading = <p role="status">{t('جارٍ التحميل', 'Loading')}</p>

  return (
    <>
      <header className="day-one-header">
        <strong>Velmont LMS</strong>
        <div className="row">
          <Button onClick={() => dispatch(setLanguage(lang === 'ar' ? 'en' : 'ar'))}>{lang === 'ar' ? 'English' : 'العربية'}</Button>
          {user && <Button busy={signingOut} onClick={signOut}>{t('خروج', 'Sign out')}</Button>}
        </div>
      </header>
      {checking ? <main className="day-one-content">{loading}</main> : error && !user ? (
        <main className="day-one-content"><p role="alert">{error}</p><Button onClick={() => dispatch(loadSession())}>{t('إعادة المحاولة', 'Retry')}</Button></main>
      ) : !user ? <SignIn /> : (
        <>
          <nav className="day-one-nav" aria-label={t('الإدارة', 'Administration')}>
            {Object.entries(labels).filter(([path]) => mayOpen(user, path)).map(([path, label]) => (
              <NavLink key={path} end={!path} to={path ? `/app/${path}` : '/app'}>{label}</NavLink>
            ))}
          </nav>
          <main className="day-one-content">
            {logoutError && <Note tone="bad">{logoutError}</Note>}
            <Suspense fallback={loading}>
              <Routes>
                <Route path="/" element={<Navigate to="/app" replace />} />
                {Object.entries(admin).map(([path, Page]) => (
                  <Route key={path} path={path ? `/app/${path}` : '/app'} element={mayOpen(user, path)
                    ? <Page />
                    : <PageHead title={t('الوصول مرفوض', 'Access denied')} />} />
                ))}
                <Route path="*" element={<PageHead title={t('الصفحة غير موجودة', 'Page not found')} />} />
              </Routes>
            </Suspense>
          </main>
        </>
      )}
      <Toasts />
    </>
  )
}
