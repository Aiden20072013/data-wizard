export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function validationMessage(message: string) {
  try {
    const issues = JSON.parse(message)
    const issue = Array.isArray(issues) ? issues[0] : null
    if (issue?.message) {
      const field = issue.path?.[0]
      return typeof field === 'string' ? `${field[0].toUpperCase()}${field.slice(1)}: ${issue.message}` : issue.message
    }
  } catch {
    return message
  }
  return message
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const headers = new Headers(options.headers)
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin' })
  if (!response.ok) {
    const type = response.headers.get('content-type') ?? ''
    const message = type.includes('application/json')
      ? (await response.json()).error
      : type.startsWith('text/plain') ? await response.text() : ''
    const fallback = response.status === 413 ? 'The upload is too large.' : 'The request could not be completed.'
    throw new ApiError(response.status, response.status < 500 && typeof message === 'string' ? validationMessage(message) : fallback)
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Unable to reach the server. Try again.'
}

export type DatasetSummary = {
  id: string
  name: string
  columns: string[]
  rowCount: number
  createdAt: string
}

export type DatasetRow = { id: number; cells: string[] }
export type Dataset = DatasetSummary & { rows: DatasetRow[] }
