// Fonction serveur Vercel : relais entre la salle de direct et Cloudflare Realtime (serveur vidéo WebRTC).
// La clé Cloudflare reste ici, côté serveur. Seuls les comptes acceptés peuvent regarder,
// et seuls les enseignants et admins peuvent diffuser.
// Variables Vercel : CF_REALTIME_APP_ID, CF_REALTIME_APP_TOKEN (+ VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).

const SB_URL = process.env.VITE_SUPABASE_URL
const SB_KEY = process.env.VITE_SUPABASE_ANON_KEY
const APP_ID = process.env.CF_REALTIME_APP_ID
const CF = `https://rtc.live.cloudflare.com/v1/apps/${APP_ID}`

async function profileOf(req) {
  const jwt = (req.headers.authorization || '').replace(/^Bearer /, '')
  if (!jwt) return null
  const headers = { apikey: SB_KEY, Authorization: `Bearer ${jwt}` }
  const user = await fetch(`${SB_URL}/auth/v1/user`, { headers }).then((r) => (r.ok ? r.json() : null))
  if (!user?.id) return null
  const [p] = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${user.id}&select=role,status`, { headers }).then((r) => r.json())
  return p
}

async function cf(path, method = 'POST', body) {
  const r = await fetch(CF + path, {
    method,
    headers: { Authorization: `Bearer ${process.env.CF_REALTIME_APP_TOKEN}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok || data.errorCode) throw new Error(data.errorDescription || `Cloudflare : erreur ${r.status}`)
  return data
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!APP_ID || !process.env.CF_REALTIME_APP_TOKEN) {
    return res.status(503).json({ error: 'Diffusion depuis le navigateur non configurée (Cloudflare Realtime, voir README).' })
  }
  try {
    const p = await profileOf(req)
    if (p?.status !== 'active') return res.status(401).json({ error: 'Compte non accepté ou session expirée.' })
    const { action, sessionId, sdp, tracks } = req.body || {}

    // L'enseignant publie sa caméra et son micro
    if (action === 'publish') {
      if (!['teacher', 'admin'].includes(p.role)) return res.status(403).json({ error: 'Réservé aux enseignants.' })
      const s = await cf('/sessions/new')
      const t = await cf(`/sessions/${s.sessionId}/tracks/new`, 'POST', {
        sessionDescription: { type: 'offer', sdp },
        tracks: tracks.map((x) => ({ location: 'local', mid: x.mid, trackName: x.trackName })),
      })
      return res.json({ sessionId: s.sessionId, sdp: t.sessionDescription.sdp })
    }

    // Un élève reçoit les pistes de l'enseignant : Cloudflare renvoie une offre à accepter
    if (action === 'view') {
      const s = await cf('/sessions/new')
      const t = await cf(`/sessions/${s.sessionId}/tracks/new`, 'POST', {
        tracks: tracks.map((trackName) => ({ location: 'remote', sessionId, trackName })),
      })
      return res.json({ sessionId: s.sessionId, sdp: t.sessionDescription?.sdp, renegotiate: t.requiresImmediateRenegotiation })
    }

    if (action === 'answer') {
      await cf(`/sessions/${sessionId}/renegotiate`, 'PUT', { sessionDescription: { type: 'answer', sdp } })
      return res.json({ ok: true })
    }

    res.status(400).json({ error: 'Action inconnue' })
  } catch (err) {
    res.status(502).json({ error: err.message })
  }
}
