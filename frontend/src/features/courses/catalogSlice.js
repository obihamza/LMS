import { createApiSlice } from '../../store/createApiSlice.js'
import { catalogEndpoints } from './services/catalogService.js'

export const catalogApi = createApiSlice('catalog', catalogEndpoints)
