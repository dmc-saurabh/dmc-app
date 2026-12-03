export const AUTHENTICATION_FAILURE_EVENT = 'dmc:authentication-failure'

export async function authenticatedFetch(input, options = {}) {
  const headers = new Headers(
    typeof Request !== 'undefined' && input instanceof Request
      ? input.headers
      : undefined
  )
  new Headers(options.headers).forEach((value, name) => {
    headers.set(name, value)
  })

  const response = await fetch(input, options)
  if (response.status === 401 && headers.has('authorization')) {
    window.dispatchEvent(new Event(AUTHENTICATION_FAILURE_EVENT))
  }
  return response
}
