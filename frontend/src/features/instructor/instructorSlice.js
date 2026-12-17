import { createApiSlice } from '../../store/createApiSlice.js'
import { instructorEndpoints } from './services/instructorService.js'

export const instructorApi = createApiSlice('instructor', instructorEndpoints)
