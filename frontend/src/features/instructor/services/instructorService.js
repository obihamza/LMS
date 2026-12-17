import { get, byId, send } from '../../../services/endpoints.js'

export const instructorEndpoints = {
  queries: {
    department: get('/instructor/department'),
    dashboard: get('/instructor/dashboard'), courses: get('/instructor/courses'), students: byId((id) => `/instructor/sections/${id}/students`), student: byId((path) => `/instructor/sections/${path}`),
    gradebook: byId((id) => `/instructor/sections/${id}/gradebook`), analytics: byId((id) => `/instructor/sections/${id}/analytics`),
    attendance: byId((id) => `/instructor/sections/${id}/attendance`), session: byId((id) => `/instructor/sessions/${id}`),
  },
  mutations: {
    decideCourse: send('put', ({ id }) => `/instructor/department/courses/${id}/decision`),
    addCourse: send('post', () => '/instructor/courses'), updateCourse: send('put', ({ id }) => `/instructor/courses/${id}`),
    notify: send('post', ({ id }) => `/instructor/sections/${id}/notify`), finalize: send('post', ({ id }) => `/instructor/sections/${id}/finalize`),
    addSession: send('post', ({ id }) => `/instructor/sections/${id}/sessions`), saveSession: send('put', ({ id }) => `/instructor/sessions/${id}`),
    excuse: send('put', ({ id }) => `/instructor/attendance/${id}/excuse`), 
  },
}
