import { get, send } from '../../../services/endpoints.js'

export const adminEndpoints = {
  queries: {
    dashboard: get('/admin/dashboard'),
    users: get('/admin/users'),
    structure: get('/admin/structure'),
    courses: get('/admin/courses'),
    sections: get('/admin/sections'),
    enrollments: ({ id, search }) => ({ url: `/admin/sections/${id}/enrollments`, params: { search } }),
  },
  mutations: {
    addUser: send('post', () => '/admin/users'),
    updateUser: send('put', ({ id }) => `/admin/users/${id}`),
    setStatus: send('put', ({ id }) => `/admin/users/${id}/status`),
    deleteUser: send('delete', ({ id }) => `/admin/users/${id}`),
    restoreUser: send('put', ({ id }) => `/admin/users/${id}/restore`),
    importUsers: send('post', () => '/admin/users/import'),
    addDepartment: send('post', () => '/admin/departments'),
    updateDepartment: send('put', ({ id }) => `/admin/departments/${id}`),
    deleteDepartment: send('delete', ({ id }) => `/admin/departments/${id}`),
    addFaculty: send('post', () => '/admin/faculties'),
    updateFaculty: send('put', ({ id }) => `/admin/faculties/${id}`),
    deleteFaculty: send('delete', ({ id }) => `/admin/faculties/${id}`),
    addTerm: send('post', () => '/admin/terms'),
    updateTerm: send('put', ({ id }) => `/admin/terms/${id}`),
    addCourse: send('post', () => '/admin/courses'),
    updateCourse: send('put', ({ id }) => `/admin/courses/${id}`),
    addSection: send('post', () => '/admin/sections'),
    updateSection: send('put', ({ id }) => `/admin/sections/${id}`),
    enroll: send('post', ({ id }) => `/admin/sections/${id}/enrollments`),
    withdraw: send('put', ({ id }) => `/admin/enrollments/${id}/withdraw`),
  },
}
