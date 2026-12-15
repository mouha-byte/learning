// Connexion Google de l'enseignant : l'app trouve seule son direct YouTube en cours (même « Non répertorié »)
// et voit quand il se termine. Seul l'identifiant client OAuth (public) est nécessaire.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const KEY = 'capbac-yt-token'
export const youtubeLinkEnabled = !!CLIENT_ID

let gis
export function preloadGoogle() {
  gis ||= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve(window.google)
    s.onerror = () => reject(new Error('Google indisponible'))
    document.head.appendChild(s)
  })
  return gis
}

export function savedToken() {
  const t = JSON.parse(sessionStorage.getItem(KEY) || 'null')
  return t && t.exp > Date.now() ? t.token : null
}

// À appeler directement dans le clic (sinon le navigateur bloque la fenêtre Google)
export function connectYouTube() {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts) return reject(new Error('Google se charge encore, réessayez dans 2 s'))
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/youtube.readonly',
        callback: (r) => {
          if (r.error) return reject(new Error(r.error_description || r.error))
          sessionStorage.setItem(KEY, JSON.stringify({ token: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 }))
          resolve(r.access_token)
        },
        error_callback: (e) => reject(new Error(e.message || 'Connexion annulée')),
      })
      .requestAccessToken()
  })
}

async function yt(path, token) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/liveBroadcasts?${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (r.status === 401) sessionStorage.removeItem(KEY)
  if (!r.ok) throw new Error(r.status === 401 ? 'Connexion YouTube expirée : reconnectez-vous' : `YouTube : erreur ${r.status}`)
  return (await r.json()).items || []
}

// Direct en cours sur la chaîne de l'enseignant, ou null
export async function findMyLive(token) {
  const [b] = await yt('part=snippet&broadcastStatus=active&broadcastType=all&maxResults=1', token)
  return b ? { id: b.id, title: b.snippet.title } : null
}

// Le direct est-il terminé sur YouTube ?
export async function isLiveOver(videoId, token) {
  const [b] = await yt(`part=status&id=${videoId}`, token)
  return b?.status?.lifeCycleStatus === 'complete'
}
