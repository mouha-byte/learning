// Direct depuis le navigateur : l'enseignant envoie sa caméra à Cloudflare Realtime (via /api/rtc),
// chaque élève reçoit l'image et le son dans la salle. WebRTC : quelques secondes de retard au plus.
import { api } from './api'

const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }]

async function call(body) {
  const token = await api.accessToken()
  if (!token) throw new Error('La diffusion depuis le navigateur n’est pas disponible en mode démo.')
  const r = await fetch('/api/rtc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(data.error || `Serveur vidéo : erreur ${r.status}`)
  return data
}

// Enseignant : publie les pistes du flux (caméra + micro) sur le direct liveId. Le serveur vérifie qu'il est
// le seul à diffuser (force : un admin reprend la main). Renvoie la connexion et l'identifiant de session.
export async function publish(stream, liveId, force = false) {
  const pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' })
  const trs = stream.getTracks().map((track) => pc.addTransceiver(track, { direction: 'sendonly' }))
  await pc.setLocalDescription(await pc.createOffer())
  const { sessionId, sdp } = await call({
    action: 'publish',
    liveId,
    force,
    sdp: pc.localDescription.sdp,
    tracks: trs.map((t) => ({ mid: t.mid, trackName: t.sender.track.kind })),
  })
  await pc.setRemoteDescription({ type: 'answer', sdp }).catch((e) => (pc.close(), Promise.reject(e)))
  return { pc, sessionId }
}

// Élève : reçoit l'image et le son de la session de l'enseignant
export async function watch(sessionId, onStream) {
  const pc = new RTCPeerConnection({ iceServers: ICE, bundlePolicy: 'max-bundle' })
  const stream = new MediaStream()
  pc.ontrack = (e) => (stream.addTrack(e.track), onStream(stream))
  try {
    const v = await call({ action: 'view', sessionId, tracks: ['video', 'audio'] })
    if (v.renegotiate) {
      await pc.setRemoteDescription({ type: 'offer', sdp: v.sdp })
      await pc.setLocalDescription(await pc.createAnswer())
      await call({ action: 'answer', sessionId: v.sessionId, sdp: pc.localDescription.sdp })
    }
  } catch (err) {
    pc.close()
    throw err
  }
  return pc
}

// Format d'enregistrement accepté par le navigateur (Chrome/Edge/Firefox : webm, Safari : mp4)
export function recorderType() {
  return ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || ''
}
