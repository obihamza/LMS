import { createApiSlice } from '../../store/createApiSlice.js'
import { coursesEndpoints } from './services/coursesService.js'

export const coursesApi = createApiSlice('courses', coursesEndpoints)
