import { createContext, useContext } from 'react'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in' | 'error'

type AuthState = {
  status: AuthStatus
  refresh: () => Promise<string | null>
  setSession: (token: string) => void
  logout: () => Promise<void>
  request: <T>(path: string, options?: RequestInit) => Promise<T>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is required')
  return auth
}
