import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Problem } from '../components/ui/ui.jsx'
import { PublicLayout } from '../layouts/PublicLayout.jsx'
import { HomePage } from '../pages/public/HomePage.jsx'

import { page } from './lazyPage.js'
import { Portal } from './Portal.jsx'

const CatalogPage = page(() => import('../pages/public/CatalogPage.jsx'), 'CatalogPage')
const CoursePage = page(() => import('../pages/public/CoursePage.jsx'), 'CoursePage')
const InstructorPage = page(() => import('../pages/public/InstructorPage.jsx'), 'InstructorPage')
const LoginPage = page(() => import('../features/auth/pages/AuthPages.jsx'), 'LoginPage')
const RegisterPage = page(() => import('../features/auth/pages/AuthPages.jsx'), 'RegisterPage')

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return undefined
    }
    // The target may still be loading when the link is followed from another page.
    let tries = 0
    const timer = setInterval(() => {
      const target = document.getElementById(hash.slice(1))
      if (target) target.scrollIntoView()
      if (target || ++tries > 20) clearInterval(timer)
    }, 100)
    return () => clearInterval(timer)
  }, [pathname, hash])
  return null
}

export function AppRoutes({ lang, status }) {
  return (
    <>
      <ScrollToTop />
      {/* Changing the language remounts the pages, so server messages are requested again in that language. */}
      <Routes key={lang}>
        <Route path="/app/*" element={<Portal />} />
        <Route element={<PublicLayout ready={status !== 'checking'} />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route path="/catalog/:id" element={<CoursePage />} />
          <Route path="/instructors/:id" element={<InstructorPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/login/student" element={<LoginPage role="student" />} />
          <Route path="/login/instructor" element={<LoginPage role="instructor" />} />
          <Route path="/login/department-head" element={<LoginPage role="department_head" />} />
          <Route path="/login/admin" element={<LoginPage role="admin" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<div className="container page"><Problem error={{ status: 404 }} /></div>} />
        </Route>
      </Routes>
    </>
  )
}
