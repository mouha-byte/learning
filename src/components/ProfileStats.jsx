import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useCatalog } from '../lib/catalog'
import { useData } from '../lib/useData'
import { SUBJECTS } from '../lib/utils'
import Loading from './Loading'

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const day = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Africa/Tunis', day: 'numeric', month: 'long', year: 'numeric' })

function Stat({ label, value, percent, note }) {
  return (
    <div className="card">
      <div className="muted small">{label}</div>
      <div className="stat">{value}</div>
      {percent != null && <div className="bar"><i style={{ width: `${percent}%` }} /></div>}
      {note && <div className="muted small">{note}</div>}
    </div>
  )
}

// Statistiques personnelles ; l'administrateur voit aussi les chiffres de la plateforme.
export default function ProfileStats({ profile }) {
  const isAdmin = profile.role === 'admin'
  const [cat] = useCatalog()
  const [data] = useData(async () => {
    const [done, messages, users, lives] = await Promise.all([
      api.listSeriesDone(), api.listMyMessages(), isAdmin ? api.listProfiles() : [], api.list('lives', 'starts_at'),
    ])
    return { done, messages, users, lives }
  }, [], 'profile-stats')
  if (!cat || !data) return <Loading />

  const lessons = cat.lessons.filter((l) => cat.progress[l.id]?.completed)
  const series = cat.series.filter((s) => cat.done.has(s.id))
  const total = cat.lessons.length + cat.series.length
  const overall = pct(lessons.length + series.length, total)
  const questions = data.messages.filter((m) => m.is_question).length

  const subjects = Object.entries(SUBJECTS).map(([key, label]) => {
    const chapterIds = new Set(cat.chapters.filter((c) => c.subject === key).map((c) => c.id))
    const all = [...cat.lessons, ...cat.series].filter((x) => chapterIds.has(x.chapter_id))
    const ok = all.filter((x) => cat.progress[x.id]?.completed || cat.done.has(x.id))
    return { label, done: ok.length, total: all.length }
  })

  const activity = [
    ...lessons.map((l) => ({ at: cat.progress[l.id].updated_at, to: `/cours/${l.id}`, kind: 'Leçon', title: l.title })),
    ...series.map((s) => ({ at: data.done.find((d) => d.series_id === s.id)?.done_at, to: `/series/${s.id}`, kind: 'Série', title: s.title })),
  ].filter((a) => a.at).sort((a, b) => new Date(b.at) - new Date(a.at))
  const activeDays = new Set([...activity, ...data.messages.map((m) => ({ at: m.created_at }))].map((a) => day(a.at))).size

  return (
    <div className="stack">
      <div className="grid stats">
        <Stat label="Progression globale" value={`${overall} %`} percent={overall} />
        <Stat label="Leçons terminées" value={`${lessons.length} / ${cat.lessons.length}`} percent={pct(lessons.length, cat.lessons.length)} />
        <Stat label="Séries faites" value={`${series.length} / ${cat.series.length}`} percent={pct(series.length, cat.series.length)} />
        <Stat label="Messages en direct" value={data.messages.length} note={`dont ${questions} question${questions > 1 ? 's' : ''}`} />
        <Stat label="Jours d’activité" value={activeDays} note={profile.created_at && `Inscrit le ${day(profile.created_at)}`} />
      </div>

      <div className="grid">
        <section className="card">
          <h3>Par matière</h3>
          {subjects.map((s) => (
            <div key={s.label} style={{ marginTop: '.7rem' }}>
              <div className="row spread small"><span>{s.label}</span><span className="muted">{s.done} / {s.total}</span></div>
              <div className="bar"><i style={{ width: `${pct(s.done, s.total)}%` }} /></div>
            </div>
          ))}
        </section>
        <section className="card">
          <h3>Activité récente</h3>
          {!activity.length && <p className="small muted">Aucune activité pour le moment.</p>}
          <ul className="list">
            {activity.slice(0, 5).map((a) => (
              <li key={a.to}>
                <Link className="grow small" to={a.to}>{a.kind} · {a.title}</Link>
                <span className="muted small">{day(a.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {isAdmin && (
        <>
          <h2>La plateforme</h2>
          <div className="grid stats">
            <Stat label="Élèves acceptés" value={data.users.filter((u) => u.role === 'student' && u.status === 'active').length} />
            <Stat label="Inscriptions en attente" value={data.users.filter((u) => u.status === 'pending').length} />
            <Stat label="Enseignants" value={data.users.filter((u) => u.role === 'teacher').length} />
            <Stat label="Contenus" value={total} note={`${cat.lessons.length} leçons, ${cat.series.length} séries`} />
            <Stat label="Directs" value={data.lives.length} />
          </div>
        </>
      )}
    </div>
  )
}
