import { List, X } from '@phosphor-icons/react'
import { Suspense, useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Brand } from '../components/navigation/Brand.jsx'
import { ThemeButton } from '../components/navigation/ThemeButton.jsx'
import { LanguageButton } from '../components/navigation/LanguageButton.jsx'
import { Button, IconButton } from '../components/ui/ui.jsx'
import { useI18n } from '../utils/i18n.js'

export function PublicLayout({ ready }) {
  const { t } = useI18n()
  const user = useSelector((state) => state.auth.user)
  const { key } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [openAt, setOpenAt] = useState(null)
  const open = openAt === key
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 12)
    read()
    window.addEventListener('scroll', read, { passive: true })
    return () => window.removeEventListener('scroll', read)
  }, [])

  return (
    <div className="public">
      <a className="skip-link" href="#main">{t('تجاوز إلى المحتوى', 'Skip to content')}</a>
      <header className={`public-head ${scrolled || open ? 'solid' : ''}`}>
        <div className="container">
          <Link to="/" className="brand-link" aria-label={t('جامعة فيلمونت، الصفحة الرئيسية', 'Velmont University, home')}><Brand /></Link>
          <nav id="site-nav" className={open ? 'open' : ''} aria-label={t('التنقل الرئيسي', 'Main')}><NavLink to="/catalog">{t('المساقات', 'Courses')}</NavLink><Link to="/#lectures">{t('المحاضرات المصورة', 'Lectures')}</Link><Link to="/#faculties">{t('الكليات', 'Faculties')}</Link></nav>
          <div className="row">
            <ThemeButton />
            <LanguageButton />
            {ready && (user ? <Button variant="dark" small to="/app">{t('بوابتي', 'My portal')}</Button> : <Button variant="dark" small to="/login">{t('تسجيل الدخول', 'Sign in')}</Button>)}
            <span className="nav-toggle"><IconButton label={open ? t('إغلاق القائمة', 'Close menu') : t('القائمة', 'Menu')} aria-expanded={open} aria-controls="site-nav" onClick={() => setOpenAt(open ? null : key)}>{open ? <X size={22} /> : <List size={22} />}</IconButton></span>
          </div>
        </div>
      </header>
      <main id="main"><Suspense fallback={null}><Outlet /></Suspense></main>
      <footer className="public-foot">
        <div className="container">
          <Brand />
          <p>{t('جامعة افتراضية أُنشئت لعرض النظام. الأسماء والعلامات بيانات تجريبية، والصور من Unsplash، والمحاضرات لأصحابها على يوتيوب.', 'A fictional university made to demonstrate the system. Names and grades are sample data. Photos are from Unsplash, and the lectures belong to their publishers on YouTube.')}</p>
        </div>
      </footer>
    </div>
  )
}
