import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import { fmtDateTime, liveState } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'
import { Broadcaster, RtcViewer, StreamVideo } from '../components/BrowserLive'
import Clock from '../components/Clock'
import { LiveBadge } from './Lives'
import Loading from '../components/Loading'

// Salle de direct : l'enseignant diffuse depuis le site, les élèves regardent et écrivent (chat et questions).
export default function LiveRoom() {
  const { id } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [autoStart] = useState(() => !!location.state?.start) // « Démarrer maintenant » depuis la page Directs
  useEffect(() => {
    // Une seule fois : recharger la page ne doit pas relancer la caméra
    if (location.state?.start) navigate(location.pathname, { replace: true, state: null })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const { isStaff, isAdmin, user } = useAuth()
  const [live, reloadLive] = useData(() => api.get('lives', id), [id])
  const [localSince, setLocalSince] = useState(null) // début de la diffusion depuis ce navigateur
  const [localStream, setLocalStream] = useState(null) // aperçu de l'enseignant qui diffuse depuis ce navigateur
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [isQ, setIsQ] = useState(false)
  const [tab, setTab] = useState('chat')
  const [sendErr, setSendErr] = useState('')
  const [cooldown, setCooldown] = useState(false) // anti-spam : 5 s entre deux messages d'élève
  const box = useRef(null)

  useEffect(() => {
    const reload = () => api.listMessages(id).then(setMsgs)
    reload()
    return api.subscribeLive(id, {
      // L'enseignant démarre, termine ou publie le replay : la salle de l'élève se met à jour sans recharger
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

  if (live === null) return <Loading />
  if (!live) return <p>Direct introuvable. <Link to="/directs">Retour</Link></p>

  const state = liveState(live)
  const questions = msgs.filter((m) => m.is_question)
  const pending = questions.filter((q) => !q.answered).length
  const shownMsgs = tab === 'chat' ? msgs : questions

  const send = async (e) => {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    setSendErr('')
    try {
      await api.sendMessage(id, body, isQ)
      api.listMessages(id).then(setMsgs, () => {}) // l'auteur voit son message tout de suite
      setIsQ(false)
      if (!isStaff) (setCooldown(true), setTimeout(() => setCooldown(false), 5000))
    } catch (err) {
      setText(body) // on ne perd pas le message
      setSendErr('Message non envoyé : ' + err.message)
    }
  }

  return (
    <div className="stack">
      <p className="small"><Link to="/directs">Retour aux directs</Link></p>
      <div className="live-layout">
        <div className="stack">
          {localStream ? (
            <div className="video">
              <StreamVideo stream={localStream} muted />
              <span className="live-clock"><i />{<Clock since={live.live_started_at || localSince || Date.now()} />}</span>
            </div>
          ) : live.rtc_session && state !== 'ended' ? (
            <RtcViewer key={live.rtc_session} sessionId={live.rtc_session} since={live.live_started_at} />
          ) : state === 'ended' ? (
            live.replay_url ? (
              <VideoPlayer key={live.replay_url} url={live.replay_url} />
            ) : (
              <div className="video video-empty">Direct terminé · le replay sera bientôt disponible</div>
            )
          ) : state === 'live' ? (
            <div className="video video-empty">Le direct va commencer : en attente de l’enseignant</div>
          ) : (
            <div className="video video-empty">Le direct commence {fmtDateTime(live.starts_at)}</div>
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
              <Broadcaster
                live={live}
                me={user?.id}
                isAdmin={isAdmin}
                autoStart={autoStart}
                onLocalStream={(stream) => (setLocalStream(stream), setLocalSince(stream ? Date.now() : null))}
                onSave={(patch) => (Object.keys(patch).length ? api.save('lives', { id, ...patch }) : Promise.resolve()).then(reloadLive)}
              />
            </div>
          )}
        </div>

        <div className="card chat">
          <div className="tabs" style={{ padding: '.6rem .6rem 0', margin: 0 }}>
            <button className={tab === 'chat' ? 'on' : ''} onClick={() => setTab('chat')}>Chat</button>
            <button className={tab === 'q' ? 'on' : ''} onClick={() => setTab('q')}>
              Questions {pending > 0 && <span className="count">{pending}</span>}
            </button>
          </div>
          <div className="chat-msgs" ref={box}>
            {!shownMsgs.length && <p className="small muted">{tab === 'chat' ? 'Aucun message.' : 'Aucune question.'}</p>}
            {shownMsgs.map((m) => (
              <div key={m.id} className={`msg ${m.is_question ? 'q' : ''} ${m.answered ? 'answered' : ''} ${m.author_role !== 'student' ? 'teacher' : ''}`}>
                <b>{m.author_name || 'Élève'}{m.author_role !== 'student' && ' (enseignant)'}</b>
                {m.is_question && <span className="badge amber" style={{ marginRight: '.35rem' }}>{m.answered ? 'Répondu' : 'Question'}</span>}
                {m.body}
                {isStaff && m.is_question && (
                  <button className="btn sm ghost" style={{ marginLeft: '.4rem', minHeight: 26 }} onClick={() => api.setAnswered(m.id, !m.answered)}>
                    {m.answered ? 'Rouvrir' : 'Marquer répondu'}
                  </button>
                )}
              </div>
            ))}
          </div>
          {sendErr && <div className="alert" style={{ margin: '0 .6rem' }}>{sendErr}</div>}
          {state !== 'ended' ? (
            <form onSubmit={send}>
              <input type="text" maxLength={500} placeholder={isQ ? 'Votre question à l’enseignant…' : 'Écrire un message…'} value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn sm" disabled={cooldown}>{cooldown ? 'Patientez' : 'Envoyer'}</button>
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
