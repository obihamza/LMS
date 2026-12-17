import { get, byId, send } from '../../../services/endpoints.js'

export const coursesEndpoints = {
  queries: { list: get('/sections'), detail: byId((id) => `/sections/${id}`), lesson: byId((id) => `/lessons/${id}`) },
  mutations: {
    enroll: send('post', ({ id }) => `/sections/${id}/enroll`), withdraw: send('delete', ({ id }) => `/sections/${id}/enroll`),
    review: send('post', ({ id }) => `/sections/${id}/review`), progress: send('post', ({ id }) => `/lessons/${id}/progress`),
    addModule: send('post', ({ id }) => `/instructor/sections/${id}/modules`), updateModule: send('put', ({ id }) => `/instructor/modules/${id}`),
    deleteModule: send('delete', ({ id }) => `/instructor/modules/${id}`), addLesson: send('post', ({ id }) => `/instructor/modules/${id}/lessons`),
    updateLesson: send('post', ({ id }) => `/instructor/lessons/${id}`), deleteLesson: send('delete', ({ id }) => `/instructor/lessons/${id}`),
  },
}
