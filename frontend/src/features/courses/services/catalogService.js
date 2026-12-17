import { get } from '../../../services/endpoints.js'

export const catalogEndpoints = {
  queries: {
    list: get('/catalog'),
    departments: get('/departments'),
  },
}
