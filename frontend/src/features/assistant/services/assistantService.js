import { byId, send } from '../../../services/endpoints.js'

export const assistantEndpoints = {
  queries: { history: byId((id) => `/sections/${id}/chat`) },
  mutations: {
    ask: send('post', ({ id }) => `/sections/${id}/chat`), advice: send('post', () => '/student/advice'),
    draft: send('post', ({ id }) => `/instructor/sections/${id}/draft-questions`), suggestGrade: send('post', ({ id }) => `/instructor/submissions/${id}/suggest-grade`),
  },
}
