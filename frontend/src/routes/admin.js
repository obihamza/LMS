import { page } from './lazyPage.js'

export const admin = {
  '': page(() => import('../features/admin/pages/OverviewPage.jsx'), 'OverviewPage'),
  users: page(() => import('../features/admin/pages/UsersPage.jsx'), 'UsersPage'),
  structure: page(() => import('../features/admin/pages/StructurePage.jsx'), 'StructurePage'),
  courses: page(() => import('../features/admin/pages/CoursesPage.jsx'), 'CoursesPage'),
  sections: page(() => import('../features/admin/pages/SectionsPage.jsx'), 'SectionsPage'),
  'sections/:id': page(() => import('../features/admin/pages/EnrollmentsPage.jsx'), 'EnrollmentsPage'),
}
