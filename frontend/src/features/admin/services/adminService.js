import { get, byId, send } from '../../../services/endpoints.js'

export const adminEndpoints = {
  queries: {
    dashboard: get('/admin/dashboard'), users: get('/admin/users'), structure: get('/admin/structure'), courses: get('/admin/courses'), sections: get('/admin/sections'),
    enrollments: ({ id, search }) => ({ url: `/admin/sections/${id}/enrollments`, params: { search } }), reviews: get('/admin/reviews'), student: byId((id) => `/admin/students/${id}`), payments: get('/admin/payments'), audit: get('/admin/audit'),
    report: ({ name, term }) => ({ url: `/admin/reports/${name}`, params: { term } }),
  },
  mutations: {
    addUser: send('post', () => '/admin/users'), updateUser: send('put', ({ id }) => `/admin/users/${id}`), setStatus: send('put', ({ id }) => `/admin/users/${id}/status`), deleteUser: send('delete', ({ id }) => `/admin/users/${id}`), restoreUser: send('put', ({ id }) => `/admin/users/${id}/restore`),
    importUsers: send('post', () => '/admin/users/import'), addDepartment: send('post', () => '/admin/departments'), updateDepartment: send('put', ({ id }) => `/admin/departments/${id}`),
    addFaculty: send('post', () => '/admin/faculties'), updateFaculty: send('put', ({ id }) => `/admin/faculties/${id}`), deleteFaculty: send('delete', ({ id }) => `/admin/faculties/${id}`),
    deleteDepartment: send('delete', ({ id }) => `/admin/departments/${id}`), addTerm: send('post', () => '/admin/terms'), updateTerm: send('put', ({ id }) => `/admin/terms/${id}`),
    addCourse: send('post', () => '/admin/courses'), updateCourse: send('put', ({ id }) => `/admin/courses/${id}`), decideCourse: send('put', ({ id }) => `/admin/courses/${id}/decision`), addSection: send('post', () => '/admin/sections'),
    updateSection: send('put', ({ id }) => `/admin/sections/${id}`), enroll: send('post', ({ id }) => `/admin/sections/${id}/enrollments`),
    withdraw: send('put', ({ id }) => `/admin/enrollments/${id}/withdraw`),
    refund: send('post', ({ id }) => `/admin/payments/${id}/refund`),
    announce: send('post', () => '/admin/announcements'), deleteAnnouncement: send('delete', ({ id }) => `/admin/announcements/${id}`),
  },
}
