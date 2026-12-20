// Never infer a component outage from a failed or malformed authenticated request.
export function componentStates(data) {
  const state = value => value === 'UP' ? 'ready' : value === 'DOWN' ? 'unavailable' : 'unknown'
  return { backend: state(data?.backend), database: state(data?.database) }
}
export function isReadyHealth(data) {
  return Boolean(data && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).length === 1 && data.status === 'UP')
}
