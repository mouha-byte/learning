import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCatalog } from '../lib/catalog'
import { useData } from '../lib/useData'
import { fmtDateTime, liveState, SECTIONS } from '../lib/utils'
import Loading from '../components/Loading'

export default function Home() {
  const { profile } = useAuth()
  const [cat] = useCatalog()
  const [lives] = useData(() => api.list('lives', 'starts_at'), [], 'lives')
  if (!cat || !lives) return <Loading />

  const completed = cat.lessons.filter((l) => cat.progress[l.id]?.completed).length
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
  const next = lives.find((l) => liveState(l) !== 'ended')
  const nextState = next && liveState(next)

  return (
    <div className="stack">
      <div>
        <h1>Bonjour {profile.full_name.split(' ')[0]}</h1>
        <p className="muted">{profile.section ? `Bac ${SECTIONS[profile.section]} · ` : ''}Histoire et Géographie</p>
      </div>

      {next && (
        <div className="card hero">
          <div className="small" style={{ opacity: 0.85 }}>
            {nextState === 'live' ? 'En direct maintenant' : 'Prochain direct'}
          </div>
          <h2 style={{ margin: '.2rem 0 .4rem' }}>{next.title}</h2>
          <p style={{ opacity: 0.9 }}>{fmtDateTime(next.starts_at)}</p>
          <Link className="btn" to={`/directs/${next.id}`}>{nextState === 'live' ? 'Rejoindre' : 'Voir le direct'}</Link>
        </div>
      )}

      <div className="grid">
        <div className="card">
          <div className="muted small">Leçons terminées</div>
          <div className="stat">{completed} / {cat.lessons.length}</div>
          <div className="bar"><i style={{ width: `${pct(completed, cat.lessons.length)}%` }} /></div>
        </div>
        <div className="card">
          <div className="muted small">Séries faites</div>
          <div className="stat">{cat.done.size} / {cat.series.length}</div>
          <div className="bar"><i style={{ width: `${pct(cat.done.size, cat.series.length)}%` }} /></div>
        </div>
      </div>

      <div className="grid">
        <Link to="/cours" className="card" style={{ color: 'inherit' }}>
          <h3>Cours</h3>
          <p className="muted small">Histoire, géographie et méthodologie de l'essai, chapitre par chapitre, en PDF.</p>
        </Link>
        <Link to="/series" className="card" style={{ color: 'inherit' }}>
          <h3>Séries corrigées</h3>
          <p className="muted small">Énoncés et corrections en PDF.</p>
        </Link>
        <Link to="/directs" className="card" style={{ color: 'inherit' }}>
          <h3>Cours en direct</h3>
          <p className="muted small">Programme, chat, questions à l'enseignant et replays.</p>
        </Link>
      </div>
    </div>
  )
}
