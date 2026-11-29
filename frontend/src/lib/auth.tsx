import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, clearToken, getToken, setToken, UNAUTHORIZED_EVENT, ApiError } from './api'
import type { AuthPayload, MePayload, Role, User } from './types'

interface AuthContextValue {
  user: User | null
  permissions: string[]
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  can: (permission: string) => boolean
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  const reset = useCallback(() => {
    clearToken()
    setUser(null)
    setPermissions([])
  }, [])

  useEffect(() => {
    let cancelled = false

    async function bootstrap() {
      if (!getToken()) {
        setLoading(false)
        return
      }

      try {
        const payload = await api.get<MePayload>('/auth/me')
        if (!cancelled) {
          setUser(payload.user)
          setPermissions(payload.permissions)
        }
      } catch (error) {
        if (!cancelled && error instanceof ApiError && error.status === 401) {
          reset()
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
    }
  }, [reset])

  useEffect(() => {
    const handler = () => {
      setUser(null)
      setPermissions([])
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handler)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handler)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const payload = await api.post<AuthPayload>('/auth/login', { email, password })
    setToken(payload.token)
    setUser(payload.user)
    setPermissions(payload.permissions)
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // A dead token is still a logged-out session.
    }
    reset()
  }, [reset])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      loading,
      login,
      logout,
      can: (permission: string) => permissions.includes(permission),
      hasRole: (...roles: Role[]) => (user ? roles.includes(user.role) : false),
    }),
    [user, permissions, loading, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
