import { useState } from 'react'

export const googlePhoto = (user) => user?.user_metadata?.avatar_url || user?.user_metadata?.picture || ''

// Photo ronde ; initiales si pas de photo ou si l'image ne charge pas
export default function Avatar({ src, name = '', size = 40 }) {
  const [broken, setBroken] = useState('')
  const style = { '--size': `${size}px` }
  if (src && src !== broken) {
    return <img className="avatar" style={style} src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} />
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  return <span className="avatar" style={style} aria-hidden="true">{initials || '?'}</span>
}
