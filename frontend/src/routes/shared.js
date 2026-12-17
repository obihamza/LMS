import { page } from './lazyPage.js'

export const shared = {
  calendar: page(() => import('../features/notifications/pages/CalendarPage.jsx'), 'CalendarPage'),
  announcements: page(() => import('../features/notifications/pages/AnnouncementsPage.jsx'), 'AnnouncementsPage'),
  notifications: page(() => import('../features/notifications/pages/NotificationsPage.jsx'), 'NotificationsPage'),
  'messages/:id?': page(() => import('../features/notifications/pages/MessagesPage.jsx'), 'MessagesPage'),
  profile: page(() => import('../features/auth/pages/ProfilePage.jsx'), 'ProfilePage'),
}
export const LessonPage = page(() => import('../features/courses/pages/LessonPage.jsx'), 'LessonPage')
