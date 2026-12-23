import { useEffect, useState } from 'react'

// Durée écoulée depuis `since`, mise à jour chaque seconde : 05:42 puis 1:05:42 après une heure
export default function Clock({ since }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const total = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000))
  const h = Math.floor(total / 3600)
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return <span className="clock">{h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`}</span>
}
