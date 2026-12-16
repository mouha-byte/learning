import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import { fmtDateTime, liveState, youtubeId } from '../lib/utils'
import { connectYouTube, createLive, findMyLive, getIngest, isLiveOver, preloadGoogle, savedToken, youtubeLinkEnabled } from '../lib/youtube'
import VideoPlayer from '../components/VideoPlayer'
import { Broadcaster, RtcViewer, StreamVideo } from '../components/BrowserLive'
import { LiveBadge } from './Lives'

export default function LiveRoom() {
  const { id } = useParams()
  const { isStaff, isAdmin, user } = useAuth()
  const [live, reloadLive] = useData(() => api.get('lives', id), [id])
  const [token, setToken] = useState(savedToken) // connexion YouTube de l'enseignant
  const [ytMsg, setYtMsg] = useState('')
  const [ingest, setIngest] = useState(null) // adresse et clé de diffusion (affichées à l'enseignant seulement)
  const [busy, setBusy] = useState(false)
  const [localStream, setLocalStream] = useState(null) // aperçu de l'enseignant qui diffuse depuis ce navigateur
  const [actErr, setActErr] = useState('') // erreur d'enregistrement d'une action de l'enseignant
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [isQ, setIsQ] = useState(false)
  const [tab, setTab] = useState('chat')
  const [links, setLinks] = useState({ stream_url: '', replay_url: '' })
  const [sendErr, setSendErr] = useState('')
  const [cooldown, setCooldown] = useState(false) // anti-spam : 5 s entre deux messages d'élève
  const box = useRef(null)

  useEffect(() => {
    const reload = () => api.listMessages(id).then(setMsgs)
    reload()
    return api.subscribeLive(id, {
      // Le prof démarre, termine ou publie le replay : la salle de l'élève se met à jour sans recharger
      onLive: () => reloadLive(),
      onMessage: (payload) => {
        const row = payload?.new
        if (!row?.id) return reload()
        setMsgs((m) => (m.some((x) => x.id === row.id) ? m.map((x) => (x.id === row.id ? row : x)) : [...m, row]))
      },
    })
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // L'état « à venir / en direct / terminé » dépend aussi de l'heure : on le recalcule chaque minute
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 60000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    box.current?.scrollTo(0, box.current.scrollHeight)
  }, [msgs.length, tab])

  // Enseignant connecté à YouTube : toutes les 15 s, on cherche son direct en cours,
  // puis on démarre la salle ; quand le direct s'arrête sur YouTube, on termine la salle (la vidéo devient le replay)
  const auto = youtubeLinkEnabled && isStaff && live && !live.rtc_session && liveState(live) !== 'ended'
  useEffect(() => {
    if (auto) preloadGoogle().catch(() => {})
  }, [auto])
  useEffect(() => {
    if (!auto || !token) return
    let stop = false
    const check = async () => {
      try {
        const vid = youtubeId(live.stream_url)
        if (!vid) {
          const b = await findMyLive(token)
          if (stop) return
          if (!b) return setYtMsg('Connecté à YouTube ✓')
          setYtMsg(`✓ Direct trouvé : « ${b.title} »`)
          await api.save('lives', { id, stream_url: `https://youtu.be/${b.id}`, status: 'live' })
          reloadLive()
        } else if (live.status === 'live' && (await isLiveOver(vid, token)) && !stop) {
          await api.save('lives', { id, status: 'ended' })
          reloadLive()
        } else if (!stop) setYtMsg('✓ Direct relié à YouTube : la salle se terminera avec lui')
      } catch (err) {
        if (stop) return
        setYtMsg(err.message)
        if (!savedToken()) setToken(null)
      }
    }
    check()
    const t = setInterval(check, 15000)
    return () => ((stop = true), clearInterval(t))
  }, [auto, token, live?.stream_url, live?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const connect = () => connectYouTube().then(setToken, (err) => setYtMsg(err.message))

  // « Ouvrir le direct » : la plateforme crée le direct YouTube, les élèves voient la salle passer en direct
  const openLive = async () => {
    setBusy(true)
    setActErr('')
    try {
      const b = await createLive(token, live)
      setIngest(b)
      await api.save('lives', { id, stream_url: `https://youtu.be/${b.id}`, status: 'live' })
      reloadLive()
    } catch (err) {
      setActErr(err.message)
      if (!savedToken()) setToken(null)
    }
    setBusy(false)
  }
  const showKey = () => getIngest(token).then(setIngest, (err) => setYtMsg(err.message))

  useEffect(() => setLinks({ stream_url: live?.stream_url || '', replay_url: live?.replay_url || '' }), [live])

  if (live === null) return <p className="muted">Chargement…</p>
  if (!live) return <p>Direct introuvable. <Link to="/directs">Retour</Link></p>

  const state = liveState(live)
  // Après la fin, YouTube garde l'enregistrement du direct à la même adresse : c'est le replay
  const videoUrl = state === 'ended' ? live.replay_url || live.stream_url : live.stream_url
  const questions = msgs.filter((m) => m.is_question)
  const shownMsgs = tab === 'chat' ? msgs : questions

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    setSendErr('')
    try {
      await api.sendMessage(id, body, isQ)
      setIsQ(false)
      if (!isStaff) (setCooldown(true), setTimeout(() => setCooldown(false), 5000))
    } catch (err) {
      setText(body) // on ne perd pas le message
      setSendErr('Message non envoyé : ' + err.message)
    }
  }
  const update = (patch) => {
    setActErr('')
    return api.save('lives', { id, ...patch }).then(reloadLive, (err) => setActErr('Non enregistré : ' + err.message))
  }
  // Terminer libère aussi le verrou de diffusion
  const setStatus = (status) => update(status === 'ended' ? { status, rtc_session: null, rtc_host: null, rtc_host_name: null } : { status })
  // Quand quelqu'un d'autre diffuse depuis son navigateur, les autres enseignants ne touchent pas aux commandes
  const canControl = !live.rtc_host || (live.rtc_host === user?.id && !localStream)

  return (
    <div className="stack">
      <p className="small"><Link to="/directs">← Directs</Link></p>
      <div className="live-layout">
        <div className="stack">
          {localStream ? (
            <div className="video"><StreamVideo stream={localStream} muted /></div>
          ) : live.rtc_session && state !== 'ended' ? (
            <RtcViewer key={live.rtc_session} sessionId={live.rtc_session} />
          ) : state === 'scheduled' && !videoUrl ? (
            <div className="video video-empty">Le direct commence {fmtDateTime(live.starts_at)}</div>
          ) : state === 'ended' && !videoUrl ? (
            <div className="video video-empty">Direct terminé · le replay sera bientôt publié</div>
          ) : (
            <VideoPlayer key={videoUrl} url={videoUrl} live={state !== 'ended'} />
          )}
          <div className="row spread">
            <h1>{live.title}</h1>
            <LiveBadge live={live} />
          </div>
          <p className="muted">{fmtDateTime(live.starts_at)} · {live.duration_min} min</p>
          {live.description && <p>{live.description}</p>}

          {isStaff && (
            <div className="card stack">
              <h3>Animer le direct</h3>
              {canControl && <div className="row">
                <button className="btn sm ok" onClick={() => setStatus('live')} disabled={live.status === 'live'}>▶ Démarrer</button>
                <button className="btn sm danger" onClick={() => setStatus('ended')} disabled={live.status === 'ended'}>■ Terminer</button>
                <button className="btn sm ghost" onClick={() => setStatus('scheduled')}>Auto (selon l'heure)</button>
              </div>}
              {actErr && <div className="alert" style={{ margin: 0 }}>{actErr}</div>}
              <Broadcaster
                live={live}
                me={user?.id}
                isAdmin={isAdmin}
                onLocalStream={setLocalStream}
                onSave={(patch) => (Object.keys(patch).length ? api.save('lives', { id, ...patch }) : Promise.resolve()).then(reloadLive)}
              />
              {canControl && <>
              <details>
                <summary className="small">Autre méthode : YouTube (OBS, téléphone ou YouTube Studio)</summary>
                <div className="stack" style={{ gap: '.5rem', marginTop: '.5rem' }}>
              {youtubeLinkEnabled ? (
                <div className="stack" style={{ gap: '.5rem' }}>
                  {state !== 'ended' && !token && (
                    <>
                      <p className="small muted" style={{ margin: 0 }}>Connectez votre chaîne YouTube une fois par séance pour ouvrir le direct d'ici.</p>
                      <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={connect}>Connecter YouTube</button>
                    </>
                  )}
                  {state !== 'ended' && token && !live.stream_url && (
                    <button type="button" className="btn ok" style={{ alignSelf: 'flex-start' }} onClick={openLive} disabled={busy}>
                      {busy ? 'Création du direct…' : '🔴 Ouvrir le direct'}
                    </button>
                  )}
                  {state !== 'ended' && token && live.stream_url && !ingest && (
                    <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={showKey}>Afficher la clé de diffusion</button>
                  )}
                  {ingest && state !== 'ended' && (
                    <div className="alert ok stack" style={{ gap: '.35rem', margin: 0 }}>
                      <b style={{ display: 'block' }}>Direct ouvert ✓ Lancez maintenant la caméra :</b>
                      <span className="small">
                        Ordinateur : <b>OBS Studio</b> (Paramètres › Stream › Service « Personnalisé »). Téléphone : appli gratuite{' '}
                        <b>Larix Broadcaster</b> (Connexions › +). Collez ces deux valeurs <b>une seule fois</b>, elles restent valables
                        pour tous les directs. Ensuite il suffit d'appuyer sur « Démarrer le streaming ».
                      </span>
                      <label className="small" style={{ margin: 0 }}>Serveur
                        <input readOnly value={ingest.url} onFocus={(e) => e.target.select()} style={{ margin: 0 }} />
                      </label>
                      <label className="small" style={{ margin: 0 }}>Clé de stream (secrète, ne la partagez pas)
                        <input readOnly value={ingest.key} onFocus={(e) => e.target.select()} style={{ margin: 0 }} />
                      </label>
                      <span className="small">L'image arrive chez les élèves 5 à 10 s après. Quand vous arrêtez le streaming, la salle se termine et la vidéo devient le replay.</span>
                    </div>
                  )}
                  {ytMsg && state !== 'ended' && <p className="small" style={{ margin: 0 }}><b>{ytMsg}</b></p>}
                  <p className="small muted" style={{ margin: 0 }}>Un direct lancé depuis YouTube Studio (webcam) est aussi trouvé automatiquement.</p>
                </div>
              ) : (
                <p className="small muted" style={{ margin: 0 }}>
                  Collez le lien du direct ci-dessous. Pour ouvrir le direct d'ici, ajoutez VITE_GOOGLE_CLIENT_ID (voir README).
                </p>
              )}
                </div>
              </details>
              <details open={!youtubeLinkEnabled}>
                <summary className="small">Lien manuel (direct YouTube ou replay)</summary>
                <form className="row" onSubmit={(e) => (e.preventDefault(), update({ stream_url: links.stream_url }))}>
                  <input style={{ flex: 1, margin: 0 }} placeholder="Lien du direct YouTube" value={links.stream_url} onChange={(e) => setLinks({ ...links, stream_url: e.target.value })} />
                  <button className="btn sm">Mettre à jour</button>
                </form>
                <form className="row" onSubmit={(e) => (e.preventDefault(), update({ replay_url: links.replay_url }))}>
                  <input style={{ flex: 1, margin: 0 }} placeholder="Autre vidéo pour le replay (sinon : celle du direct)" value={links.replay_url} onChange={(e) => setLinks({ ...links, replay_url: e.target.value })} />
                  <button className="btn sm">Publier le replay</button>
                </form>
              </details>
              </>}
            </div>
          )}
        </div>

        <div className="card chat">
          <div className="tabs" style={{ padding: '.6rem .6rem 0', margin: 0 }}>
            <button className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>Chat</button>
            <button className={tab === 'q' ? 'on' : ''} onClick={() => setTab('q')}>
              Questions ({questions.filter((q) => !q.answered).length})
            </button>
          </div>
          <div className="chat-msgs" ref={box}>
            {!shownMsgs.length && <p className="small muted">{tab === 'chat' ? 'Aucun message.' : 'Aucune question.'}</p>}
            {shownMsgs.map((m) => (
              <div key={m.id} className={`msg ${m.is_question ? 'q' : ''} ${m.answered ? 'answered' : ''} ${m.author_role !== 'student' ? 'teacher' : ''}`}>
                <b>{m.author_name || 'Élève'}{m.author_role !== 'student' && ' 🎓'}</b>
                {m.is_question && <span className="badge amber" style={{ marginRight: '.35rem' }}>{m.answered ? 'Répondu' : 'Question'}</span>}
                {m.body}
                {isStaff && m.is_question && (
                  <button className="btn sm ghost" style={{ marginLeft: '.4rem', minHeight: 26 }} onClick={() => api.setAnswered(m.id, !m.answered)}>
                    {m.answered ? 'Rouvrir' : '✓ Répondu'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {sendErr && <div className="alert" style={{ margin: '0 .6rem' }}>{sendErr}</div>}
          {state !== 'ended' ? (
            <form onSubmit={send}>
              <input type="text" maxLength={500} placeholder={isQ ? 'Votre question à l’enseignant…' : 'Écrire un message…'} value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn sm" disabled={cooldown}>{cooldown ? '…' : 'Envoyer'}</button>
              {!isStaff && (
                <label className="check"><input type="checkbox" checked={isQ} onChange={(e) => setIsQ(e.target.checked)} /> C'est une question pour l'enseignant</label>
              )}
            </form>
          ) : (
            <p className="small muted" style={{ padding: '.75rem 1rem', margin: 0, borderTop: '1px solid var(--line)' }}>Le chat est fermé.</p>
          )}
        </div>
      </div>
    </div>
  )
}
