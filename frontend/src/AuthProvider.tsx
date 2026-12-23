import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError, apiRequest } from './api'
import { AuthContext, type AuthStatus } from './auth-context'

type Session = { accessToken: string }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const token = useRef<string | null>(null)
  const refreshing = useRef<Promise<string | null> | null>(null)

  const setSession = useCallback((accessToken: string | null) => {
    token.current = accessToken
    setStatus(accessToken ? 'signed-in' : 'signed-out')
  }, [])

  const refresh = useCallback(() => {
    if (!refreshing.current) {
      refreshing.current = apiRequest<Session>('/auth/refresh', { method: 'POST' })
        .then(({ accessToken }) => {
          setSession(accessToken)
          return accessToken
        })
        .catch((error: unknown) => {
          if (error instanceof ApiError && [401, 422].includes(error.status)) {
            setSession(null)
            return null
          }
          throw error
        })
        .finally(() => { refreshing.current = null })
    }
    return refreshing.current
  }, [setSession])

  useEffect(() => {
    refresh().catch(() => setStatus('error'))
  }, [refresh])

  const logout = useCallback(async () => {
    await refreshing.current
    try {
      await apiRequest<void>('/auth/logout', { method: 'POST' })
    } catch (error) {
      if (!(error instanceof ApiError && [401, 422].includes(error.status))) throw error
    }
    setSession(null)
  }, [setSession])

  const request = useCallback(async <T,>(path: string, options?: RequestInit): Promise<T> => {
    const current = token.current
    if (!current) throw new ApiError(401, 'Sign in to continue.')
    try {
      return await apiRequest<T>(path, options, current)
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401) || !token.current || options?.signal?.aborted) throw error
      const next = token.current === current ? await refresh() : token.current
      if (!next) throw error
      return apiRequest<T>(path, options, next)
    }
  }, [refresh])

  return <AuthContext.Provider value={{ status, refresh, setSession, logout, request }}>{children}</AuthContext.Provider>
}
