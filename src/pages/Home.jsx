import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCatalog } from '../lib/catalog'
import { useData } from '../lib/useData'
import { fmtDateTime, liveState, SECTIONS, SUBJECTS } from '../lib/utils'
import Loading from '../components/Loading'

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const until = (date) => {
  const min = Math.round((new Date(date) - Date.now()) / 60000)
  if (min < 60) return `dans ${Math.max(min, 1)} min`
  if (min < 1440) return `dans ${Math.round(min / 60)} h`
  const days = Math.round(min / 1440)
  return `dans ${days} jour${days > 1 ? 's' : ''}`
}

export default function Home() {
  const { profile } = useAuth()
  const [cat] = useCatalog()
  const [lives] = useData(() => api.list('lives', 'starts_at'), [], 'lives')
  if (!cat || !lives) return <Loading />

  const completed = cat.lessons.filter((l) => cat.progress[l.id]?.completed).length
  const overall = pct(completed + cat.done.size, cat.lessons.length + cat.series.length)
  const nextLive = lives.find((l) => liveState(l) !== 'ended')
  const isLive = nextLive && liveState(nextLive) === 'live'
  // Première leçon non terminée, dans l'ordre des chapitres
  const nextLesson = cat.chapters.flatMap((c) => cat.lessons.filter((l) => l.chapter_id === c.id).map((l) => ({ ...l, chapter: c }))).find((l) => !cat.progress[l.id]?.completed)

  return (
    <div className="stack appear">
      <header className="pagehead">
        <div className="pagehead-text">
          <h1>Bonjour {profile.full_name.split(' ')[0]}</h1>
          <p>{profile.section ? `Bac ${SECTIONS[profile.section]} · ` : ''}Histoire et Géographie</p>
        </div>
        <div className="ring" style={{ '--p': overall }} role="img" aria-label={`Progression ${overall} %`}>
          <b>{overall}%</b>
        </div>
      </header>

      {nextLive && (
        <Link to={`/directs/${nextLive.id}`} className={`card next-live ${isLive ? 'now' : ''}`}>
          <span className={`badge ${isLive ? 'red' : ''}`}>{isLive ? 'En direct maintenant' : `Prochain direct ${until(nextLive.starts_at)}`}</span>
          <h2>{nextLive.title}</h2>
          <div className="row spread">
            <span className="small muted">{fmtDateTime(nextLive.starts_at)}</span>
            <span className="btn sm">{isLive ? 'Rejoindre' : 'Voir la salle'}</span>
          </div>
        </Link>
      )}

      {nextLesson && (
        <Link to={`/cours/${nextLesson.id}`} className={`card resume s-${nextLesson.chapter.subject}`}>
          <span className="chip">{SUBJECTS[nextLesson.chapter.subject]}</span>
          <div className="small muted">Continuez votre programme</div>
          <h3>{nextLesson.title}</h3>
          <span className="go">Ouvrir la leçon →</span>
        </Link>
      )}

      <div className="tiles">
        <Link to="/cours" className="card tile s-histoire">
          <b>{completed}<small>/{cat.lessons.length}</small></b>
          <span>Leçons terminées</span>
          <div className="bar"><i style={{ width: `${pct(completed, cat.lessons.length)}%` }} /></div>
        </Link>
        <Link to="/series" className="card tile s-geographie">
          <b>{cat.done.size}<small>/{cat.series.length}</small></b>
          <span>Séries faites</span>
          <div className="bar"><i style={{ width: `${pct(cat.done.size, cat.series.length)}%` }} /></div>
        </Link>
        <Link to="/semaine" className="card tile s-methodologie">
          <b>Ma semaine</b>
          <span>Planifiez vos révisions</span>
        </Link>
        <Link to="/directs" className="card tile">
          <b>Replays</b>
          <span>Revoyez les directs passés</span>
        </Link>
      </div>
    </div>
  )
}
