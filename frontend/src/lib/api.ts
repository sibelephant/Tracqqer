type ApiError = {
  error?: {
    message?: string
  }
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/v1'

async function parseApiResponse<T>(response: Response): Promise<T> {
  const body = (await response.json().catch(() => null)) as ApiError | T | null

  if (!response.ok) {
    const isApiError =
      body !== null && typeof body === 'object' && 'error' in body
    const message =
      isApiError && body.error?.message
        ? body.error.message
        : `Request failed with ${response.status}`
    throw new Error(message)
  }

  return body as T
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
) {
  const headers = new Headers(options.headers)
  headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  })

  return parseApiResponse<T>(response)
}
