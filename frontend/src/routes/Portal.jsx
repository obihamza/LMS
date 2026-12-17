import { Suspense } from 'react'
import { useSelector } from 'react-redux'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Problem } from '../components/ui/ui.jsx'
import { mayOpen } from '../utils/permissions.js'
import { AppLayout } from '../layouts/AppLayout.jsx'
import { routes } from './portalRoutes.js'

/** A page that belongs to another role, or needs a permission this person lacks, shows "no access". Anything else is "not found". */
function UnknownPage({ user }) {
  const path = useLocation().pathname.replace(/^\/app\/?/, '').split('/')[0]
  const exists = Object.entries(routes).some(([role, pages]) => (role !== user.role || !mayOpen(user, path)) && Object.keys(pages).some((key) => key.split('/')[0] === path))
  return <Problem error={{ status: exists ? 403 : 404 }} />
}

export function Portal() {
  const { user, status, expired, loggedOut } = useSelector((state) => state.auth)
  const location = useLocation()
  if (status === 'checking') return null
  if (!user) return <Navigate to="/login" replace state={loggedOut ? null : { from: location.pathname, expired }} />
  return (
    <AppLayout>
      <Suspense fallback={null}>
        <Routes>
          {Object.entries(routes[user.role]).filter(([path]) => mayOpen(user, path)).map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
          <Route path="*" element={<UnknownPage user={user} />} />
        </Routes>
      </Suspense>
    </AppLayout>
  )
}
