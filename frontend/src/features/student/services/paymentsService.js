import { get, byId, send } from '../../../services/endpoints.js'

export const paymentsEndpoints = {
  queries: { list: get('/payments'), detail: byId((id) => `/payments/${id}`) },
  mutations: { start: send('post', ({ id }) => `/sections/${id}/pay`), finishDemo: send('post', ({ id }) => `/payments/${id}/demo`) },
}
