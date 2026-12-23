import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import NewLive from '../components/NewLive'
import { fmtDay, fmtTime, googleCalendarUrl, liveState } from '../lib/utils'
import PageHead from '../components/PageHead'
import Loading from '../components/Loading'

export function LiveBadge({ live }) {
  const st = liveState(live)
  if (st === 'live') return <span className="badge red">En direct</span>
  if (st === 'ended') return <span className="badge gray">{live.replay_url ? 'Replay' : 'Terminé'}</span>
  return <span className="badge">À venir</span>
}

export default function Lives() {
  const { isAdmin } = useAuth()
  const [lives, reload] = useData(() => api.list('lives', 'starts_at'), [], 'lives')
  if (!lives) return <Loading />
  const upcoming = lives.filter((l) => liveState(l) !== 'ended')
  const past = lives.filter((l) => liveState(l) === 'ended').reverse()

  // Programme groupé par jour
  const days = {}
  upcoming.forEach((l) => (days[fmtDay(l.starts_at)] ||= []).push(l))

  return (
    <div className="stack appear">
      <PageHead title="Cours en direct" subtitle="Posez vos questions à l'enseignant" value={upcoming.length} label="à venir" />
      {isAdmin && <NewLive onCreated={reload} />}
      {!upcoming.length && <p className="muted">Aucun direct programmé.</p>}
      {Object.entries(days).map(([day, items]) => (
        <section key={day}>
          <h2 style={{ textTransform: 'capitalize' }}>{day}</h2>
          <div className="stack">
            {items.map((l) => (
              <article key={l.id} className={`card event ${liveState(l) === 'live' ? 'now' : ''}`}>
                <div className="time">
                  <b>{fmtTime(l.starts_at)}</b>
                  <span>{l.duration_min} min</span>
                </div>
                <div className="grow">
                  <LiveBadge live={l} />
                  <h3>{l.title}</h3>
                  {l.description && <p className="small muted">{l.description}</p>}
                  <div className="row actions">
                    <Link className="btn sm" to={`/directs/${l.id}`}>{liveState(l) === 'live' ? 'Rejoindre' : 'Ouvrir la salle'}</Link>
                    <a className="btn sm ghost" href={googleCalendarUrl(l)} target="_blank" rel="noreferrer">Google Agenda</a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {past.length > 0 && (
        <section>
          <h2>Directs passés et replays</h2>
          <div className="card">
            <ul className="rows">
              {past.map((l) => (
                <li key={l.id}>
                  <Link to={`/directs/${l.id}`} className="item">
                    <span className="num play" aria-hidden="true">▶</span>
                    <span className="grow">
                      <b>{l.title}</b>
                      <span className="small muted">{fmtDay(l.starts_at)}</span>
                    </span>
                    <LiveBadge live={l} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
