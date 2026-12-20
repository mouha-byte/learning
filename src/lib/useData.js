import { useCallback, useEffect, useState } from 'react'

// Dernières données reçues, par clé : une page déjà visitée s'affiche tout de suite puis se met à jour.
const cache = new Map()
export const clearCache = () => cache.clear()

// Charge des données asynchrones ; renvoie [data, reload, error]. key (facultatif) : active le cache.
export function useData(fn, deps = [], key) {
  const [state, setState] = useState(() => ({ key, data: cache.get(key) ?? null }))
  const [error, setError] = useState(null)
  const load = useCallback(() => {
    setError(null)
    return fn().then(
      (data) => {
        if (key) cache.set(key, data)
        setState({ key, data })
      },
      (e) => setError(e.message)
    )
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  return [state.key === key ? state.data : cache.get(key) ?? null, load, error]
}
