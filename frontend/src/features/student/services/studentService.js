import { get, send } from '../../../services/endpoints.js'

export const studentEndpoints = {
  queries: {
    dashboard: get('/student/dashboard'), tasks: get('/student/tasks'), statistics: get('/student/statistics'),
    attendance: get('/student/attendance'), recommendations: get('/student/recommendations'),
  },
  mutations: { goal: send('put', () => '/student/goal'), excuse: send('post', ({ id }) => `/attendance/${id}/excuse`) },
}
