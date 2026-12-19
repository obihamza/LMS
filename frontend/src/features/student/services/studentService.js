import { get, send } from '../../../services/endpoints.js'

export const studentEndpoints = {
  queries: {
    coursePlan: get('/student/course-plan'),
    dashboard: get('/student/dashboard'), tasks: get('/student/tasks'), statistics: get('/student/statistics'),
    attendance: get('/student/attendance'), recommendations: get('/student/recommendations'),
  },
  mutations: { goal: send('put', () => '/student/goal'), excuse: send('post', ({ id }) => `/attendance/${id}/excuse`) },
}
