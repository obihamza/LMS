import { get, byId, send } from '../../../services/endpoints.js'

export const assessmentsEndpoints = {
  queries: {
    detail: byId((id) => `/assessments/${id}`), submissions: byId((id) => `/instructor/assessments/${id}/submissions`),
    submission: byId((id) => `/instructor/submissions/${id}`), queue: get('/instructor/grading'),
  },
  mutations: {
    submit: send('post', ({ id }) => `/assessments/${id}/submit`), draft: send('post', ({ id }) => `/assessments/${id}/draft`), start: send('post', ({ id }) => `/assessments/${id}/start`),
    finish: send('post', ({ id }) => `/submissions/${id}/finish`), create: send('post', ({ id }) => `/instructor/sections/${id}/assessments`),
    update: send('put', ({ id }) => `/instructor/assessments/${id}`), remove: send('delete', ({ id }) => `/instructor/assessments/${id}`),
    questions: send('put', ({ id }) => `/instructor/assessments/${id}/questions`), marks: send('put', ({ id }) => `/instructor/assessments/${id}/marks`),
    publishGrades: send('post', ({ id }) => `/instructor/assessments/${id}/publish-grades`), grade: send('put', ({ id }) => `/instructor/submissions/${id}/grade`),
    sendBack: send('put', ({ id }) => `/instructor/submissions/${id}/return`),
  },
}
