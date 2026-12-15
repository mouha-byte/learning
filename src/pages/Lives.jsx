import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { downloadIcs, fmtDay, fmtTime, googleCalendarUrl, liveState } from '../lib/utils'

export function LiveBadge({ live }) {
  const st = liveState(live)
  if (st === 'live') return <span className="badge red"><span className="live-dot" />En direct</span>
  if (st === 'ended') return <span className="badge gray">{live.replay_url || live.stream_url ? 'Replay' : 'Terminé'}</span>
  return <span className="badge">À venir</span>
}

export default function Lives() {
  const [lives] = useData(() => api.list('lives', 'starts_at'))
  if (!lives) return <p className="muted">Chargement…</p>
  const upcoming = lives.filter((l) => liveState(l) !== 'ended')
  const past = lives.filter((l) => liveState(l) === 'ended').reverse()

  // Programme groupé par jour
  const days = {}
  upcoming.forEach((l) => (days[fmtDay(l.starts_at)] ||= []).push(l))

  return (
    <div className="stack">
      <h1>Cours en direct</h1>
      {!upcoming.length && <p className="muted">Aucun direct programmé.</p>}
      {Object.entries(days).map(([day, items]) => (
        <section key={day}>
          <h2 style={{ textTransform: 'capitalize' }}>{day}</h2>
          <div className="stack">
            {items.map((l) => (
              <div key={l.id} className="card">
                <div className="row spread">
                  <div>
                    <div className="row" style={{ gap: '.5rem' }}><b>{fmtTime(l.starts_at)}</b><LiveBadge live={l} /></div>
                    <h3 style={{ marginTop: '.3rem' }}>{l.title}</h3>
                    {l.description && <p className="small muted">{l.description}</p>}
                  </div>
                </div>
                <div className="row">
                  <Link className="btn sm" to={`/directs/${l.id}`}>{liveState(l) === 'live' ? 'Rejoindre' : 'Ouvrir la salle'}</Link>
                  <a className="btn sm ghost" href={googleCalendarUrl(l)} target="_blank" rel="noreferrer">🔔 Google Agenda</a>
                  <button className="btn sm ghost" onClick={() => downloadIcs(l)}>📅 Rappel (.ics)</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {past.length > 0 && (
        <section>
          <h2>Directs passés et replays</h2>
          <div className="card">
            <ul className="list">
              {past.map((l) => (
                <li key={l.id}>
                  <div className="grow">
                    <Link to={`/directs/${l.id}`} style={{ color: 'inherit', fontWeight: 600 }}>{l.title}</Link>
                    <div className="small muted">{fmtDay(l.starts_at)}</div>
                  </div>
                  <LiveBadge live={l} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
