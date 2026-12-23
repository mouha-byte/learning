import { useEffect, useRef, useState } from 'react'
import Clock from './Clock'
import { openCamera } from '../lib/camera'
import { publish, recorderType, watch } from '../lib/rtc'
import { connectYouTube, preloadGoogle, savedToken, uploadReplay, youtubeLinkEnabled } from '../lib/youtube'

// Vidéo d'un flux (aperçu de l'enseignant, ou direct reçu par l'élève)
function StreamVideo({ stream, muted }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  // La salle prend la forme de l'image : verticale si l'enseignant filme avec son téléphone debout
  const fit = (e) => {
    const { videoWidth: w, videoHeight: h, parentElement: box } = e.target
    if (!w || !h) return
    box.style.aspectRatio = `${w} / ${h}`
    box.style.setProperty('--ratio', w / h)
    box.classList.toggle('portrait', h > w)
  }
  return <video ref={ref} autoPlay playsInline muted={muted} onLoadedMetadata={fit} onResize={fit} />
}

// Élève : direct de l'enseignant dans la salle. Se reconnecte tout seul si la connexion tombe.
export function RtcViewer({ sessionId, since }) {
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
      {stream && since && <span className="live-clock"><i /><Clock since={since} /></span>}
      {msg && <div className="video-empty video-overlay">{msg}</div>}
      {stream && muted && (
        <button className="btn sm unmute" onClick={() => setMuted(false)}>Activer le son</button>
      )}
    </div>
  )
}

// Enseignant : diffuse sa caméra et son micro depuis le site, enregistre le cours, puis envoie
// l'enregistrement sur sa chaîne YouTube à la fin (replay automatique dans la salle).
// Une seule personne diffuse : les autres enseignants voient qui diffuse (un admin peut reprendre la main).
export function Broadcaster({ live, me, isAdmin, autoStart, onSave, onLocalStream }) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [record, setRecord] = useState(null) // { url, name } : copie locale de l'enregistrement
  const [upload, setUpload] = useState(null) // { progress, done, msg, error }
  const [ytErr, setYtErr] = useState('')
  const [ytOk, setYtOk] = useState(() => !!savedToken())
  const [ytBusy, setYtBusy] = useState(false)
  const [ytHint, setYtHint] = useState('')
  const endDialog = useRef(null)
  const [publishYt, setPublishYt] = useState(true) // publier le replay sur YouTube à la fin ?
  const [replayBlob, setReplayBlob] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const s = useRef({}) // stream, pc, recorder, finished (promesse du fichier)

  useEffect(() => {
    if (youtubeLinkEnabled) preloadGoogle().catch(() => {})
  }, [])
  // Fermer l'onglet pendant le direct ou l'envoi du replay : on prévient
  const sending = upload && !upload.done && !upload.error
  useEffect(() => {
    if (!on && !sending) return
    const warn = (e) => (e.preventDefault(), (e.returnValue = ''))
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [on, sending])
  useEffect(() => () => stopAll(), []) // eslint-disable-line react-hooks/exhaustive-deps

  const stopAll = () => {
    const { stream, pc, recorder } = s.current
    if (recorder?.state === 'recording') recorder.stop()
    pc?.close()
    stream?.getTracks().forEach((t) => t.stop())
    s.current = { finished: s.current.finished }
    onLocalStream(null)
  }

  // La fenêtre Google doit s'ouvrir pendant le clic : on la demande avant toute attente
  const askYouTube = () => {
    if (!youtubeLinkEnabled) return Promise.resolve(null)
    if (savedToken()) return Promise.resolve(savedToken())
    setYtErr('')
    setYtBusy(true)
    return connectYouTube().then(
      (token) => (setYtBusy(false), setYtOk(true), setYtHint(''), token),
      (e) => {
        setYtBusy(false)
        setYtOk(false)
        setYtErr(e.message)
        setYtHint(
          e.type === 'popup_failed_to_open' ? 'Autorisez les fenêtres pop-up pour ce site, puis réessayez.'
          : 'Si Google affichait « accès bloqué » ou « application non validée » : ajoutez ce compte Google dans Google Cloud, Google Auth Platform > Audience > Utilisateurs test. Vérifiez aussi que « YouTube Data API v3 » est activée.'
        )
        return null
      }
    )
  }

  const start = async (force = false, auto = false) => {
    if (force && !confirm(`Couper la diffusion de ${live.rtc_host_name} et diffuser à sa place ?`)) return
    // Démarrage automatique : pas de clic, donc pas de fenêtre Google ; on la demandera à la fin du direct
    const yt = publishYt && !auto ? askYouTube() : Promise.resolve(null)
    setBusy(true)
    setErr('')
    setRecord(null)
    setUpload(null)
    try {
      await yt
      const stream = await openCamera()
      s.current.stream = stream
      onLocalStream(stream)
      const { pc } = await publish(stream, live.id, force) // le serveur enregistre la session et le verrou
      s.current.pc = pc
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') setErr('Connexion au serveur vidéo perdue : arrêtez puis relancez la diffusion.')
      }
      // Enregistrement du cours pour le replay
      const type = recorderType()
      if (type) {
        const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1_000_000 })
        const chunks = []
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
        s.current.finished = new Promise((res) => (recorder.onstop = () => res(new Blob(chunks, { type: type.split(';')[0] }))))
        recorder.start(5000)
        s.current.recorder = recorder
      }
      await onSave({}) // recharge le direct
      setStartedAt(Date.now())
      setOn(true)
    } catch (e) {
      stopAll()
      setErr(
        e.name === 'NotAllowedError' ? 'Autorisez la caméra et le micro (à gauche de l’adresse du site), puis réessayez.'
        : e.name === 'NotFoundError' ? 'Aucune caméra ou micro trouvé sur cet appareil.'
        : e.message
      )
    }
    setBusy(false)
  }

  // Envoie le cours sur YouTube et fait de la vidéo le replay de la salle
  const sendReplay = async (token, blob) => {
    setUpload({ progress: 0 })
    try {
      const day = new Date(live.starts_at).toLocaleDateString('fr-FR')
      const v = await uploadReplay(token, blob, { title: `${live.title} (${day})`, description: live.description }, (progress) => setUpload({ progress }))
      await onSave({ replay_url: `https://youtu.be/${v.id}` })
      setReplayBlob(null)
      setUpload({
        done: true,
        msg: v.privacy === 'private'
          ? 'Vidéo envoyée, mais YouTube l’a mise en privé : les élèves ne peuvent pas la voir tant que l’application n’est pas validée par YouTube (voir README).'
          : 'Replay publié : les élèves le voient dans la salle. YouTube peut mettre quelques minutes à le traiter.',
        error: v.privacy === 'private',
      })
    } catch (e) {
      setUpload({ error: true, msg: `Le replay n’a pas pu être envoyé : ${e.message}. Vous pouvez réessayer ou télécharger la vidéo.` })
    }
  }

  // La confirmation est une fenêtre de la page (pas confirm()) : le clic sur « Oui » peut ouvrir la fenêtre Google, même sur téléphone
  const stop = async () => {
    endDialog.current?.close()
    const wantYt = publishYt
    const yt = wantYt ? askYouTube() : Promise.resolve(null) // la connexion dure 1 h : on la renouvelle si besoin, pendant le clic
    const finished = s.current.finished
    stopAll()
    setOn(false)
    await onSave({ rtc_session: null, rtc_host: null, rtc_host_name: null, status: 'ended' }).catch((e) => setErr(e.message))
    if (!finished) return
    const blob = await finished
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
    setRecord({ url: URL.createObjectURL(blob), name: `${live.title.replace(/[^\w\- ]+/g, '').trim() || 'direct'}.${ext}` })
    setReplayBlob(blob) // gardée : on peut encore la publier plus tard
    const token = await yt
    if (token) await sendReplay(token, blob)
  }
  // Publication après coup (choix « non » à la fin, ou envoi échoué) : le clic ouvre la fenêtre Google si besoin
  const publishNow = async () => {
    const token = await askYouTube()
    if (token) await sendReplay(token, replayBlob)
  }

  const autoDone = useRef(false)
  useEffect(() => {
    if (!autoStart || autoDone.current) return
    autoDone.current = true
    start(false, true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (kind, value, set) => {
    s.current.stream?.getTracks().filter((t) => t.kind === kind).forEach((t) => (t.enabled = value))
    set(value)
  }

  const otherHost = live.rtc_host && live.rtc_host !== me && live.status !== 'ended'
  const stale = !on && live.rtc_host === me && live.status !== 'ended' // diffusion coupée (page rechargée)

  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      {otherHost && !on ? (
        <div className="alert info" style={{ margin: 0 }}>
          <b>{live.rtc_host_name}</b> diffuse ce direct. Une seule personne peut diffuser : vous pouvez regarder et répondre
          aux questions.
          {isAdmin && (
            <button type="button" className="btn sm ghost" style={{ marginLeft: '.5rem' }} onClick={() => start(true)} disabled={busy}>
              Reprendre la main
            </button>
          )}
        </div>
      ) : on ? (
        <>
        <div className="clock-row">
          <Clock since={live.live_started_at || startedAt || Date.now()} />
          <span className="small muted">durée du direct</span>
        </div>
        <div className="controls">
          <button type="button" className={`btn ${mic ? 'ghost' : 'off'}`} aria-pressed={!mic} onClick={() => toggle('audio', !mic, setMic)}>
            {mic ? 'Couper le micro' : 'Activer le micro'}
          </button>
          <button type="button" className={`btn ${cam ? 'ghost' : 'off'}`} aria-pressed={!cam} onClick={() => toggle('video', !cam, setCam)}>
            {cam ? 'Couper la caméra' : 'Activer la caméra'}
          </button>
          <button type="button" className="btn end" onClick={() => endDialog.current.showModal()}>Terminer le direct</button>
        </div>
        </>
      ) : live.status !== 'ended' ? (
        <div className="row">
          <button type="button" className="btn ok" onClick={() => start()} disabled={busy}>
            {busy ? 'Connexion…' : stale ? 'Reprendre la diffusion' : 'Démarrer la diffusion'}
          </button>
          {stale && (
            <button type="button" className="btn ghost" onClick={() => onSave({ rtc_session: null, rtc_host: null, rtc_host_name: null, status: 'ended' })}>
              Terminer le direct
            </button>
          )}
        </div>
      ) : !record && !upload ? (
        <p className="small muted" style={{ margin: 0 }}>Ce direct est terminé.{live.replay_url ? ' Le replay est en ligne.' : ''}</p>
      ) : null}

      {err && <div className="alert" style={{ margin: 0 }}>{err}</div>}
      <dialog ref={endDialog} className="modal" onClick={(e) => e.target === endDialog.current && endDialog.current.close()}>
        <div className="modal-body">
          <h2>Terminer le direct ?</h2>
          <p className="muted">Le cours se termine pour tous les élèves.</p>
          {youtubeLinkEnabled && (
            <label className="check switch">
              <input type="checkbox" checked={publishYt} onChange={(e) => setPublishYt(e.target.checked)} />
              <span>Publier le replay sur YouTube</span>
            </label>
          )}
          <div className="modal-actions">
            <button type="button" className="btn ghost" autoFocus onClick={() => endDialog.current.close()}>Continuer le direct</button>
            <button type="button" className="btn end" onClick={stop}>Oui, terminer</button>
          </div>
        </div>
      </dialog>
      {youtubeLinkEnabled && !upload && live.status !== 'ended' && (
        <div className={`yt ${publishYt && ytOk && savedToken() ? 'ok' : ''}`}>
          <label className="check switch" style={{ margin: 0, flex: 1, minWidth: 200 }}>
            <input type="checkbox" checked={publishYt} onChange={(e) => setPublishYt(e.target.checked)} />
            <span>
              <b>Publier le replay sur YouTube</b>
              <span className="small" style={{ display: 'block' }}>
                {!publishYt ? 'Non : le cours sera seulement proposé au téléchargement à la fin.'
                  : ytBusy ? 'Terminez dans la fenêtre Google qui vient de s’ouvrir.'
                  : ytOk && savedToken() ? 'YouTube connecté : le cours sera envoyé sur votre chaîne à la fin du direct.'
                  : ytErr ? `Non connecté. Cause : ${ytErr}. ${ytHint}`
                  : 'Connectez votre chaîne maintenant ou au démarrage du direct.'}
              </span>
            </span>
          </label>
          {publishYt && !(ytOk && savedToken()) && (
            <button type="button" className="btn sm" disabled={ytBusy} onClick={askYouTube}>{ytBusy ? 'En cours…' : 'Connecter YouTube'}</button>
          )}
        </div>
      )}
      {!on && !record && !otherHost && live.status !== 'ended' && (
        <p className="small muted" style={{ margin: 0 }}>
          La caméra et le micro de cet appareil sont diffusés aux élèves dans la salle. Gardez cet onglet ouvert pendant tout le
          cours. Sur téléphone, choisissez le sens (debout ou couché) avant de démarrer et gardez-le. {youtubeLinkEnabled && 'Au démarrage, connectez votre chaîne YouTube : à la fin, le cours y est enregistré et devient le replay.'}
        </p>
      )}
      {upload && !upload.done && !upload.error && (
        <div className="alert info stack" style={{ margin: 0, gap: '.4rem' }}>
          <span>Envoi du replay sur YouTube : {Math.round((upload.progress || 0) * 100)} %. Gardez cet onglet ouvert.</span>
          <div className="bar"><i style={{ width: `${(upload.progress || 0) * 100}%` }} /></div>
        </div>
      )}
      {upload?.msg && <div className={`alert ${upload.error ? '' : 'ok'}`} style={{ margin: 0 }}>{upload.msg}</div>}
      {record && (
        <div className="stack" style={{ gap: '.5rem' }}>
          {youtubeLinkEnabled && replayBlob && (!upload || upload.error) && (
            <button type="button" className="btn" onClick={publishNow}>Publier le replay sur YouTube</button>
          )}
          <p className="small" style={{ margin: 0 }}>
            Copie du cours sur cet appareil : <a href={record.url} download={record.name}>télécharger la vidéo</a>.
          </p>
        </div>
      )}
    </div>
  )
}

export { StreamVideo }
