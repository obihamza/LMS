export const get = (url) => (params) => ({ url, params })
export const byId = (build) => (id) => ({ url: build(id) })
export const send = (method, build) => ({ body, ...ids } = {}) => ({ url: build(ids), method, body })
