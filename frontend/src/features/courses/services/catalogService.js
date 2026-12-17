import { get, byId } from '../../../services/endpoints.js'

export const catalogEndpoints = {
  queries: {
    home: get('/home'), list: get('/catalog'), departments: get('/departments'),
    course: byId((id) => `/catalog/${id}`), instructor: byId((id) => `/instructors/${id}`),
  },
}
