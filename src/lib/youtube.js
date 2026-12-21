// Replay automatique : à la fin du direct, l'enregistrement fait dans le navigateur de l'enseignant
// est envoyé sur sa chaîne YouTube (« Non répertoriée »), puis affiché dans la salle.
// Seul l'identifiant client OAuth (public) est nécessaire.
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID
const KEY = 'capbac-yt-upload'
export const youtubeLinkEnabled = !!CLIENT_ID

let gis
export function preloadGoogle() {
  gis ||= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve(window.google)
    s.onerror = () => ((gis = null), reject(new Error('le service Google est inaccessible (bloqueur de publicités ou connexion ?)')))
    document.head.appendChild(s)
  })
  return gis
}

export function savedToken() {
  const t = JSON.parse(sessionStorage.getItem(KEY) || 'null')
  return t && t.exp > Date.now() ? t.token : null
}

// À appeler directement dans un clic (sinon le navigateur bloque la fenêtre Google)
export async function connectYouTube() {
  // Le script Google peut ne pas être chargé (réseau lent, première tentative échouée) : on le (re)charge, la fenêtre s'ouvre juste après
  if (!window.google?.accounts) await preloadGoogle()
  return new Promise((resolve, reject) => {
    window.google.accounts.oauth2
      .initTokenClient({
        client_id: CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/youtube.upload',
        callback: (r) => {
          if (r.error) return reject(Object.assign(new Error(r.error_description || r.error), { type: r.error }))
          sessionStorage.setItem(KEY, JSON.stringify({ token: r.access_token, exp: Date.now() + (r.expires_in - 60) * 1000 }))
          resolve(r.access_token)
        },
        error_callback: (e) =>
          reject(Object.assign(new Error(
            e.type === 'popup_closed' ? 'la fenêtre Google a été fermée avant la fin'
            : e.type === 'popup_failed_to_open' ? 'le navigateur a bloqué la fenêtre Google'
            : e.message || 'connexion annulée'
          ), { type: e.type })),
      })
      .requestAccessToken()
  })
}

// Envoi « reprenable » en un seul morceau, avec la progression (0 à 1).
// Renvoie { id, privacy } : privacy vaut « private » si YouTube a verrouillé la vidéo.
export async function uploadReplay(token, blob, { title, description }, onProgress) {
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Type': blob.type,
      'X-Upload-Content-Length': String(blob.size),
    },
    body: JSON.stringify({
      snippet: { title: title.slice(0, 100), description: description || '', categoryId: '27' },
      status: { privacyStatus: 'unlisted', selfDeclaredMadeForKids: false },
    }),
  })
  if (!init.ok) {
    const e = await init.json().catch(() => ({}))
    const reason = e.error?.errors?.[0]?.reason
    throw new Error(
      init.status === 401 ? 'Connexion YouTube expirée'
      : reason === 'youtubeSignupRequired' ? 'Ce compte Google n’a pas de chaîne YouTube'
      : `YouTube : ${e.error?.message || 'erreur ' + init.status}`
    )
  }
  const url = init.headers.get('Location')
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('PUT', url)
    x.setRequestHeader('Authorization', `Bearer ${token}`)
    x.setRequestHeader('Content-Type', blob.type)
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    x.onload = () => {
      if (x.status >= 300) return reject(new Error(`Envoi sur YouTube : erreur ${x.status}`))
      const v = JSON.parse(x.responseText)
      resolve({ id: v.id, privacy: v.status?.privacyStatus })
    }
    x.onerror = () => reject(new Error('Envoi sur YouTube interrompu (connexion internet)'))
    x.send(blob)
  })
}
