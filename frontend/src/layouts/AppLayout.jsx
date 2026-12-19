import {
  Bell, BookOpen, Books, Buildings, CalendarBlank, ChalkboardTeacher, ChartBar, ChartLine, ChatText, CheckSquare, ClockCounterClockwise, Exam, House, List,
  ListChecks, Megaphone, NotePencil, Question, Receipt, SignOut, Star, Student, UserCheck, UserCircle, Users, X,
} from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Brand } from '../components/navigation/Brand.jsx'
import { ThemeButton } from '../components/navigation/ThemeButton.jsx'
import { LanguageButton } from '../components/navigation/LanguageButton.jsx'
import { TermCard } from '../features/student/components/TermCard.jsx'
import { Avatar, IconButton } from '../components/ui/ui.jsx'
import { loadSession, logout } from '../features/auth/authSlice.js'
import { useI18n } from '../utils/i18n.js'
import { roleName } from '../utils/labels.js'
import { mayOpen } from '../utils/permissions.js'

const menus = (t, payments) => ({
  student: [
    [null, [['', t('يومي', 'My day'), House], ['courses', t('مساقاتي', 'My courses'), Books], ['tasks', t('التسليمات', 'Coursework'), ListChecks], ['calendar', t('التقويم', 'Calendar'), CalendarBlank]]],
    [t('سجلي', 'My record'), [['grades', t('العلامات', 'Grades'), Exam], ['attendance', t('الحضور', 'Attendance'), CheckSquare], ['statistics', t('إحصائياتي', 'My statistics'), ChartLine], ...(payments ? [['payments', t('مدفوعاتي', 'My payments'), Receipt]] : [])]],
    [t('التواصل', 'Contact'), [['assistant', t('المساعد الدراسي', 'Study assistant'), Question], ['messages', t('الرسائل', 'Messages'), ChatText], ['announcements', t('الإعلانات', 'Announcements'), Megaphone]]],
  ],
  instructor: [
    [null, [['department', t('رئاسة القسم', 'Department Head'), Buildings]]],
    [null, [['', t('قائمة العمل', 'Work list'), House], ['sections', t('الشعب', 'Sections'), ChalkboardTeacher], ['grading', t('التصحيح', 'Grading'), NotePencil], ['calendar', t('التقويم', 'Calendar'), CalendarBlank]]],
    [t('المحتوى', 'Content'), [['question-generator', t('مولّد الأسئلة', 'Question generator'), Question], ['my-courses', t('مقترحات المساقات', 'Course proposals'), BookOpen]]],
    [t('التواصل', 'Contact'), [['messages', t('الرسائل', 'Messages'), ChatText], ['announcements', t('الإعلانات', 'Announcements'), Megaphone]]],
  ],
  admin: [
    [null, [['', t('القرارات', 'Decisions'), House], ['approvals', t('الموافقات', 'Approvals'), UserCheck], ['reports', t('التقارير', 'Reports'), ChartBar]]],
    [t('السجلات', 'Records'), [['users', t('المستخدمون', 'Users'), Users], ['structure', t('الكليات والفصول', 'Faculties and terms'), Buildings], ['courses', t('المساقات', 'Courses'), Books], ['sections', t('الشعب والتسجيل', 'Sections and enrolment'), Student], ['payments', t('المدفوعات', 'Payments'), Receipt]]],
    [t('المتابعة', 'Oversight'), [['reviews', t('التقييمات', 'Reviews'), Star], ['announcements', t('الإعلانات والتقويم', 'Announcements'), Megaphone], ['messages', t('الرسائل', 'Messages'), ChatText], ['audit', t('سجل العمليات', 'Audit log'), ClockCounterClockwise]]],
  ],
})

export function AppLayout({ children }) {
  const i18n = useI18n()
  const { name, t } = i18n
  const dispatch = useDispatch()
  const user = useSelector((state) => state.auth.user)
  const { pathname } = useLocation()
  const [openAt, setOpenAt] = useState(null)
  const open = openAt === pathname

  // Keeps the unread counters current without a socket server.
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === 'visible' && dispatch(loadSession()), 60000)
    return () => clearInterval(timer)
  }, [dispatch])
  useEffect(() => {
    if (!open) return undefined
    const close = (event) => event.key === 'Escape' && setOpenAt(null)
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [open])

  return (
    <div className="app">
      <a className="skip-link" href="#main">{t('تجاوز إلى المحتوى', 'Skip to content')}</a>
      {open && <div className="scrim" onClick={() => setOpenAt(null)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} id="menu">
        <div className="sidebar-head"><Link to="/" className="brand-link"><Brand /></Link><IconButton label={t('إغلاق القائمة', 'Close menu')} onClick={() => setOpenAt(null)}><X size={20} /></IconButton></div>
        <nav aria-label={t('قائمة البوابة', 'Portal')}>
          {menus(t, user.payments)[user.role].map(([title, items]) => [title, items.filter(([path]) => mayOpen(user, path))]).filter(([, items]) => items.length).map(([title, items], index) => (
            <div key={title ?? index}>
              {title && <p className="nav-title">{title}</p>}
              <ul>
                {items.map(([path, label, Icon]) => (
                  <li key={path}>
                    <NavLink to={path ? `/app/${path}` : '/app'} end={!path}>
                      <Icon size={19} aria-hidden />{label}
                      {path === 'messages' && user.unread_messages > 0 && <span className="count">{user.unread_messages}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {user.term && <TermCard term={user.term} />}
      </aside>
      <div className="app-body">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" aria-expanded={open} aria-controls="menu" aria-label={t('القائمة', 'Menu')} onClick={() => setOpenAt(pathname)}><List size={22} /></button>
          <div className="topbar-user"><strong>{name(user)}</strong><span>{mayOpen(user, 'department') ? t('رئيس القسم', 'Department Head') : roleName(t)[user.role]}{user.profile?.student_number && ` · ${user.profile.student_number}`}</span></div>
          <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
            <ThemeButton />
            <LanguageButton />
            <Link className="icon-btn" to="/app/notifications" aria-label={t(`الإشعارات، غير المقروء ${user.unread_notifications}`, `Notifications, ${user.unread_notifications} unread`)}>
              <Bell size={20} />{user.unread_notifications > 0 && <span className="count" aria-hidden>{user.unread_notifications}</span>}
            </Link>
            <Link className="icon-btn" to="/app/profile" aria-label={t('الملف الشخصي', 'Profile')} title={t('الملف الشخصي', 'Profile')}>{user.photo ? <Avatar name={name(user)} photo={user.photo} /> : <UserCircle size={21} />}</Link>
            <IconButton label={t('تسجيل الخروج', 'Sign out')} onClick={() => dispatch(logout())}><SignOut size={20} className="flip" /></IconButton>
          </div>
        </header>
        <main id="main" className={['/app', '/app/department'].includes(pathname.replace(/\/$/, '')) ? 'content dashboard' : 'content'}>{children}</main>
      </div>
    </div>
  )
}
