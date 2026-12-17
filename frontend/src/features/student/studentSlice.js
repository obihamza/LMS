import { createApiSlice } from '../../store/createApiSlice.js'
import { studentEndpoints } from './services/studentService.js'

export const studentApi = createApiSlice('student', studentEndpoints)
