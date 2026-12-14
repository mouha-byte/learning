import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import { fmtDateTime, liveState } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'
import { LiveBadge } from './Lives'

export default function LiveRoom() {
  const { id } = useParams()
  const { isStaff } = useAuth()
  const [live, reloadLive] = useData(() => api.get('lives', id), [id])
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [isQ, setIsQ] = useState(false)
  const [tab, setTab] = useState('chat')
  const [links, setLinks] = useState({ stream_url: '', replay_url: '' })
  const [sendErr, setSendErr] = useState('')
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

  useEffect(() => setLinks({ stream_url: live?.stream_url || '', replay_url: live?.replay_url || '' }), [live])

  if (live === null) return <p className="muted">Chargement…</p>
  if (!live) return <p>Direct introuvable. <Link to="/directs">Retour</Link></p>

  const state = liveState(live)
  const videoUrl = state === 'ended' ? live.replay_url : live.stream_url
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
    } catch (err) {
      setText(body) // on ne perd pas le message
      setSendErr('Message non envoyé : ' + err.message)
    }
  }
  const update = (patch) => api.save('lives', { id, ...patch }).then(reloadLive)
  const setStatus = (status) => update({ status })

  return (
    <div className="stack">
      <p className="small"><Link to="/directs">← Directs</Link></p>
      <div className="live-layout">
        <div className="stack">
          {state === 'scheduled' && !live.stream_url ? (
            <div className="video video-empty">Le direct commence {fmtDateTime(live.starts_at)}</div>
          ) : state === 'ended' && !live.replay_url ? (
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
              <div className="row">
                <button className="btn sm ok" onClick={() => setStatus('live')} disabled={live.status === 'live'}>▶ Démarrer</button>
                <button className="btn sm danger" onClick={() => setStatus('ended')} disabled={live.status === 'ended'}>■ Terminer</button>
                <button className="btn sm ghost" onClick={() => setStatus('scheduled')}>Auto (selon l'heure)</button>
              </div>
              <form className="row" onSubmit={(e) => (e.preventDefault(), update({ stream_url: links.stream_url }))}>
                <input style={{ flex: 1, margin: 0 }} placeholder="Lien du direct YouTube" value={links.stream_url} onChange={(e) => setLinks({ ...links, stream_url: e.target.value })} />
                <button className="btn sm">Mettre à jour</button>
              </form>
              <form className="row" onSubmit={(e) => (e.preventDefault(), update({ replay_url: links.replay_url }))}>
                <input style={{ flex: 1, margin: 0 }} placeholder="Lien YouTube du replay" value={links.replay_url} onChange={(e) => setLinks({ ...links, replay_url: e.target.value })} />
                <button className="btn sm">Publier le replay</button>
              </form>
              <p className="small muted">
                Diffusez depuis YouTube Studio (webcam ou OBS) en visibilité « Non répertoriée ». YouTube enregistre le direct :
                après la fin, le même lien sert de replay.
              </p>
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
              <button className="btn sm">Envoyer</button>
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
