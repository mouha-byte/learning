import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { api } from './api'
import { clearCache } from './useData'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, profile: null })

  const lastUser = useRef(null)

  const load = useCallback(async (user) => {
    // Autre compte ou déconnexion : on oublie les données de la personne précédente
    if (lastUser.current !== (user?.id ?? null)) clearCache()
    lastUser.current = user?.id ?? null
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
