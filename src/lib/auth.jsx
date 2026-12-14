import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from './api'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, profile: null })

  const load = useCallback(async (user) => {
    const profile = user ? await api.getProfile(user.id).catch(() => null) : null
    setState({ loading: false, user, profile })
  }, [])

  useEffect(() => {
    api.getUser().then(load)
    return api.onAuthChange((u) => load(u))
  }, [load])

  const refresh = () => load(state.user)
  const p = state.profile
  const value = {
    ...state,
    refresh,
    isActive: p?.status === 'active',
    isStaff: p?.status === 'active' && ['teacher', 'admin'].includes(p.role),
    isAdmin: p?.status === 'active' && p.role === 'admin',
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
