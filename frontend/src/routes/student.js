import { page } from './lazyPage.js'
import { shared, LessonPage } from './shared.js'

export const student = {
  '': page(() => import('../features/student/pages/TodayPage.jsx'), 'TodayPage'),
  courses: page(() => import('../features/student/pages/MyCoursesPage.jsx'), 'MyCoursesPage'),
  'sections/:id/:tab?': page(() => import('../features/student/pages/SectionPage.jsx'), 'SectionPage'),
  'lessons/:id': LessonPage,
  tasks: page(() => import('../features/student/pages/TasksPage.jsx'), 'TasksPage'),
  'assessments/:id': page(() => import('../features/student/pages/AssessmentPage.jsx'), 'AssessmentPage'),
  grades: page(() => import('../features/student/pages/GradesPage.jsx'), 'GradesPage'),
  attendance: page(() => import('../features/student/pages/AttendancePage.jsx'), 'AttendancePage'),
  statistics: page(() => import('../features/student/pages/StatisticsPage.jsx'), 'StatisticsPage'),
  payments: page(() => import('../features/student/pages/PaymentPages.jsx'), 'PaymentsPage'),
  'payments/:id': page(() => import('../features/student/pages/PaymentPages.jsx'), 'PaymentPage'),
  'assistant/:id?': page(() => import('../features/student/pages/AssistantPage.jsx'), 'AssistantPage'),
  ...shared,
}
