import { useEffect, useRef, useState } from 'react'
import { publish, recorderType, watch } from '../lib/rtc'

// Vidéo d'un flux (aperçu de l'enseignant, ou direct reçu par l'élève)
function StreamVideo({ stream, muted }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  return <video ref={ref} autoPlay playsInline muted={muted} />
}

// Élève : direct de l'enseignant dans la salle. Se reconnecte tout seul si la connexion tombe.
export function RtcViewer({ sessionId }) {
  const [stream, setStream] = useState(null)
  const [muted, setMuted] = useState(true) // le navigateur n'autorise la lecture automatique qu'en muet
  const [msg, setMsg] = useState('Connexion au direct…')

  useEffect(() => {
    let pc, timer, dead
    const connect = async () => {
      try {
        pc = await watch(sessionId, (s) => (setStream(s), setMsg('')))
        if (dead) return pc.close()
        pc.onconnectionstatechange = () => {
          if (['failed', 'closed'].includes(pc.connectionState) && !dead) retry('Connexion perdue, reconnexion…')
        }
      } catch (err) {
        // Nos propres erreurs (compte, configuration) sont affichées ; le reste veut dire que l'image n'est pas encore là
        retry(/Compte|configurée|démo/.test(err.message) ? err.message : 'En attente de l’image de l’enseignant…')
      }
    }
    const retry = (text) => {
      setMsg(text)
      setStream(null)
      pc?.close()
      clearTimeout(timer)
      timer = setTimeout(connect, 4000)
    }
    connect()
    return () => ((dead = true), clearTimeout(timer), pc?.close())
  }, [sessionId])

  return (
    <div className="video">
      {stream && <StreamVideo stream={stream} muted={muted} />}
      {msg && <div className="video-empty video-overlay">{msg}</div>}
      {stream && muted && (
        <button className="btn sm unmute" onClick={() => setMuted(false)}>🔊 Activer le son</button>
      )}
    </div>
  )
}

// Enseignant : diffuse sa caméra et son micro depuis le navigateur, et enregistre le cours.
// Une seule personne diffuse : les autres enseignants voient qui diffuse (un admin peut reprendre la main).
export function Broadcaster({ live, me, isAdmin, onSave, onLocalStream }) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [record, setRecord] = useState(null) // { url, name } du fichier enregistré
  const s = useRef({}) // stream, pc, recorder, chunks

  // Fermer l'onglet pendant le direct coupe l'image des élèves : on prévient
  useEffect(() => {
    if (!on) return
    const warn = (e) => (e.preventDefault(), (e.returnValue = ''))
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [on])
  useEffect(() => () => stopAll(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const stopAll = () => {
    const { stream, pc, recorder } = s.current
    if (recorder?.state === 'recording') recorder.stop()
    pc?.close()
    stream?.getTracks().forEach((t) => t.stop())
    s.current = {}
    onLocalStream(null)
  }

  const start = async (force = false) => {
    if (force && !confirm(`Couper la diffusion de ${live.rtc_host_name} et diffuser à sa place ?`)) return
    setBusy(true)
    setErr('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 25 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      s.current.stream = stream
      onLocalStream(stream)
      const { pc } = await publish(stream, live.id, force) // le serveur enregistre la session et le verrou
      s.current.pc = pc
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') setErr('Connexion au serveur vidéo perdue : arrêtez puis relancez la diffusion.')
      }
      // Enregistrement local du cours pour le replay
      const type = recorderType()
      if (type) {
        const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1_000_000 })
        const chunks = []
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: type.split(';')[0] })
          const ext = type.includes('mp4') ? 'mp4' : 'webm'
          setRecord({ url: URL.createObjectURL(blob), name: `${live.title.replace(/[^\w\- ]+/g, '').trim() || 'direct'}.${ext}` })
        }
        recorder.start(5000)
        s.current.recorder = recorder
      }
      await onSave({}) // recharge le direct
      setOn(true)
    } catch (e) {
      stopAll()
      setErr(
        e.name === 'NotAllowedError' ? 'Autorisez la caméra et le micro (icône à gauche de l’adresse), puis réessayez.'
        : e.name === 'NotFoundError' ? 'Aucune caméra ou micro trouvé sur cet appareil.'
        : e.message
      )
    }
    setBusy(false)
  }

  const stop = async () => {
    if (!confirm('Terminer le direct pour tous les élèves ?')) return
    stopAll()
    setOn(false)
    await onSave({ rtc_session: null, rtc_host: null, rtc_host_name: null, status: 'ended' })
  }

  const toggle = (kind, value, set) => {
    s.current.stream?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = value))
    set(value)
  }

  const otherHost = live.rtc_host && live.rtc_host !== me && live.status !== 'ended'

  return (
    <div className="stack" style={{ gap: '.5rem' }}>
      {!on && otherHost ? (
        <div className="alert info" style={{ margin: 0 }}>
          🔴 <b>{live.rtc_host_name}</b> diffuse ce direct. Une seule personne peut diffuser : vous pouvez regarder et répondre
          aux questions.
          {isAdmin && (
            <button type="button" className="btn sm ghost" style={{ marginLeft: '.5rem' }} onClick={() => start(true)} disabled={busy}>
              Reprendre la main
            </button>
          )}
        </div>
      ) : !on ? (
        <button type="button" className="btn ok" style={{ alignSelf: 'flex-start' }} onClick={() => start()} disabled={busy}>
          {busy ? 'Connexion…' : live.rtc_host === me ? '🎥 Reprendre la diffusion' : '🎥 Diffuser depuis ce navigateur'}
        </button>
      ) : (
        <div className="row">
          <span className="badge red">● Vous êtes en direct</span>
          <button type="button" className="btn sm ghost" onClick={() => toggle('audio', !mic, setMic)}>{mic ? '🎙️ Couper le micro' : '🔇 Activer le micro'}</button>
          <button type="button" className="btn sm ghost" onClick={() => toggle('video', !cam, setCam)}>{cam ? '📷 Couper la caméra' : '🚫 Activer la caméra'}</button>
          <button type="button" className="btn sm danger" onClick={stop}>■ Arrêter le direct</button>
        </div>
      )}
      {err && <div className="alert" style={{ margin: 0 }}>{err}</div>}
      {!on && !record && !otherHost && (
        <p className="small muted" style={{ margin: 0 }}>
          Caméra et micro de cet appareil, sans autre logiciel. Gardez cet onglet ouvert pendant tout le cours ; le cours est
          enregistré sur cet appareil pour le replay.
        </p>
      )}
      {record && (
        <div className="alert ok" style={{ margin: 0 }}>
          Enregistrement du cours prêt : <a href={record.url} download={record.name}><b>télécharger la vidéo</b></a>. Mettez-la
          en ligne sur YouTube en « Non répertoriée », puis collez son lien dans « Lien du replay » ci-dessous.
        </div>
      )}
    </div>
  )
}

export { StreamVideo }
