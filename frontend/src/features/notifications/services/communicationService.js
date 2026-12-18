import { get, byId, send } from '../../../services/endpoints.js'

export const communicationEndpoints = {
  queries: {
    calendar: get('/calendar'), announcements: get('/announcements'), notifications: get('/notifications'), conversations: get('/messages'), thread: byId((id) => `/messages/${id}`),
  },
  mutations: { read: send('post', () => '/notifications/read'), send: send('post', ({ id }) => `/messages/${id}`), password: send('put', () => '/password') },
}
