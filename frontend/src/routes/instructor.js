import { page } from './lazyPage.js'
import { shared, LessonPage } from './shared.js'

export const instructor = {
  department: page(() => import('../features/instructor/pages/DepartmentPage.jsx'), 'DepartmentPage'),
  '': page(() => import('../features/instructor/pages/WorkPage.jsx'), 'WorkPage'),
  sections: page(() => import('../features/instructor/pages/SectionsPage.jsx'), 'SectionsPage'),
  'sections/:id/:tab?': page(() => import('../features/instructor/pages/SectionPage.jsx'), 'SectionPage'),
  'sections/:id/students/:studentId': page(() => import('../features/instructor/pages/StudentRecordPage.jsx'), 'StudentRecordPage'),
  'sessions/:id': page(() => import('../features/instructor/pages/SessionPage.jsx'), 'SessionPage'),
  'lessons/:id': LessonPage,
  'assessments/:id/:tab?': page(() => import('../features/instructor/pages/AssessmentPage.jsx'), 'AssessmentPage'),
  grading: page(() => import('../features/instructor/pages/GradingPage.jsx'), 'GradingPage'),
  'grading/:id': page(() => import('../features/instructor/pages/GradeSubmissionPage.jsx'), 'GradeSubmissionPage'),
  'question-generator': page(() => import('../features/instructor/pages/QuestionGeneratorPage.jsx'), 'QuestionGeneratorPage'),
  'my-courses': page(() => import('../features/instructor/pages/ProposalsPage.jsx'), 'ProposalsPage'),
  ...shared,
}
