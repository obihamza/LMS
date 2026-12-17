import { page } from './lazyPage.js'
import { shared } from './shared.js'

export const admin = {
  '': page(() => import('../features/admin/pages/OverviewPage.jsx'), 'OverviewPage'),
  users: page(() => import('../features/admin/pages/UsersPage.jsx'), 'UsersPage'),
  approvals: page(() => import('../features/admin/pages/ApprovalsPage.jsx'), 'ApprovalsPage'),
  structure: page(() => import('../features/admin/pages/StructurePage.jsx'), 'StructurePage'),
  courses: page(() => import('../features/admin/pages/CoursesPage.jsx'), 'CoursesPage'),
  sections: page(() => import('../features/admin/pages/SectionsPage.jsx'), 'SectionsPage'),
  'sections/:id': page(() => import('../features/admin/pages/EnrollmentsPage.jsx'), 'EnrollmentsPage'),
  'students/:id': page(() => import('../features/admin/pages/StudentFilePage.jsx'), 'StudentFilePage'),
  reports: page(() => import('../features/admin/pages/ReportsPage.jsx'), 'ReportsPage'),
  payments: page(() => import('../features/admin/pages/PaymentsPage.jsx'), 'PaymentsPage'),
  reviews: page(() => import('../features/admin/pages/ReviewsPage.jsx'), 'ReviewsPage'),
  audit: page(() => import('../features/admin/pages/AuditPage.jsx'), 'AuditPage'),
  ...shared,
}
