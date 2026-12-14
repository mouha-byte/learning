import { useCallback, useEffect, useState } from 'react'

// Charge des données asynchrones ; renvoie [data, reload, error]
export function useData(fn, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(() => {
    setError(null)
    return fn().then(setData, (e) => setError(e.message))
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  return [data, load, error]
}
