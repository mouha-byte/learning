// Connexion Google de l'enseignant : la plateforme crée le direct YouTube (« Non répertorié »), le trouve s'il a été
// lancé dans YouTube Studio, et voit quand il se termine. Seul l'identifiant client OAuth (public) est nécessaire.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const KEY = 'capbac-yt-token-2' // -2 : droit de créer des directs (l'ancien n'avait que la lecture)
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
        scope: 'https://www.googleapis.com/auth/youtube',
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

async function yt(path, token, method = 'GET', body) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
  })
  if (r.status === 401) sessionStorage.removeItem(KEY)
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    const reason = data.error?.errors?.[0]?.reason
    throw new Error(
      r.status === 401 ? 'Connexion YouTube expirée : reconnectez-vous'
      : reason === 'liveStreamingNotEnabled' ? 'Le direct n’est pas encore activé sur votre chaîne : YouTube Studio > Créer > Passer au direct (activation sous 24 h)'
      : `YouTube : ${data.error?.message || 'erreur ' + r.status}`
    )
  }
  return data
}

// Direct en cours sur la chaîne de l'enseignant, ou null
export async function findMyLive(token) {
  const [b] = (await yt('liveBroadcasts?part=snippet&broadcastStatus=active&broadcastType=all&maxResults=1', token)).items || []
  return b ? { id: b.id, title: b.snippet.title } : null
}

// Le direct est-il terminé sur YouTube ?
export async function isLiveOver(videoId, token) {
  const [b] = (await yt(`liveBroadcasts?part=status&id=${videoId}`, token)).items || []
  return b?.status?.lifeCycleStatus === 'complete'
}

// Clé de diffusion permanente « Cap Bac » : OBS ou l'appli du téléphone est réglé une seule fois
export async function getIngest(token) {
  const { items = [] } = await yt('liveStreams?part=snippet,cdn&mine=true&maxResults=50', token)
  const s =
    items.find((x) => x.snippet.title === 'Cap Bac') ||
    (await yt('liveStreams?part=snippet,cdn,contentDetails', token, 'POST', {
      snippet: { title: 'Cap Bac' },
      cdn: { ingestionType: 'rtmp', resolution: 'variable', frameRate: 'variable' },
      contentDetails: { isReusable: true },
    }))
  return { streamId: s.id, url: s.cdn.ingestionInfo.ingestionAddress, key: s.cdn.ingestionInfo.streamName }
}

// Crée le direct (non répertorié) et le relie à la clé : il démarre dès que la caméra envoie l'image
// et s'arrête quand elle s'arrête ; YouTube l'enregistre pour le replay.
export async function createLive(token, { title, description }) {
  const ingest = await getIngest(token)
  const b = await yt('liveBroadcasts?part=snippet,status,contentDetails', token, 'POST', {
    snippet: { title: title.slice(0, 100), description: description || '', scheduledStartTime: new Date().toISOString() },
    status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: false },
    contentDetails: { enableAutoStart: true, enableAutoStop: true, enableDvr: true, recordFromStart: true, latencyPreference: 'low' },
  })
  await yt(`liveBroadcasts/bind?id=${b.id}&part=id&streamId=${ingest.streamId}`, token, 'POST')
  return { id: b.id, ...ingest }
}
