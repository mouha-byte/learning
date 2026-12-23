// Fonction serveur Vercel : relais entre la salle de direct et Cloudflare Realtime (serveur vidéo WebRTC).
// La clé Cloudflare reste ici, côté serveur. Seuls les comptes acceptés peuvent regarder,
// seuls les enseignants et admins peuvent diffuser, et une seule personne à la fois par direct.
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
  const [p] = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${user.id}&select=id,full_name,role,status`, { headers }).then((r) => r.json())
  return p && { ...p, headers }
}

// Met à jour le direct avec les droits de l'enseignant (RLS). filter : condition en plus (verrou).
async function patchLive(p, liveId, fields, filter = '') {
  const r = await fetch(`${SB_URL}/rest/v1/lives?id=eq.${liveId}${filter}`, {
    method: 'PATCH',
    headers: { ...p.headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify(fields),
  })
  if (!r.ok) throw new Error('Base de données : ' + ((await r.json().catch(() => ({}))).message || r.status))
  return r.json()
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
    const { action, sessionId, sdp, tracks, liveId, force } = req.body || {}

    // L'enseignant publie sa caméra et son micro
    if (action === 'publish') {
      if (!['teacher', 'admin'].includes(p.role)) return res.status(403).json({ error: 'Seul l’enseignant peut diffuser ; vous pouvez regarder et poser vos questions.' })
      if (!/^[\w-]{36}$/.test(liveId || '')) return res.status(400).json({ error: 'Direct inconnu' })
      // Verrou : on réserve le direct seulement s'il est libre ou déjà à nous (un admin peut forcer)
      const lock = force && p.role === 'admin' ? '' : `&or=(rtc_host.is.null,rtc_host.eq.${p.id})`
      const [mine] = await patchLive(p, liveId, { rtc_host: p.id, rtc_host_name: p.full_name || 'Enseignant' }, lock)
      if (!mine) {
        const [cur] = await fetch(`${SB_URL}/rest/v1/lives?id=eq.${liveId}&select=rtc_host_name`, { headers: p.headers }).then((r) => r.json())
        return res.status(409).json({ error: `${cur?.rtc_host_name || 'Un autre enseignant'} diffuse déjà ce direct. Une seule personne peut diffuser.` })
      }
      const s = await cf('/sessions/new')
      const t = await cf(`/sessions/${s.sessionId}/tracks/new`, 'POST', {
        sessionDescription: { type: 'offer', sdp },
        tracks: tracks.map((x) => ({ location: 'local', mid: x.mid, trackName: x.trackName })),
      })
      // Heure de début : gardée si le direct reprend après un rechargement. Sans la colonne (script 007 pas lancé), on ignore.
      const started = await fetch(`${SB_URL}/rest/v1/lives?id=eq.${liveId}&select=status,live_started_at`, { headers: p.headers })
        .then((r) => (r.ok ? r.json() : []))
        .then(([cur]) => (cur?.status === 'live' && cur.live_started_at) || new Date().toISOString())
        .catch(() => null)
      await patchLive(p, liveId, { rtc_session: s.sessionId, status: 'live', ...(started && { live_started_at: started }) })
        .catch(() => patchLive(p, liveId, { rtc_session: s.sessionId, status: 'live' }))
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
