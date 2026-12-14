import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'
import VideoPlayer from '../components/VideoPlayer'

export default function Lesson() {
  const { id } = useParams()
  const [cat, reload] = useCatalog()
  if (!cat) return <p className="muted">Chargement…</p>
  const lesson = cat.lessons.find((l) => l.id === id)
  if (!lesson) return <p>Leçon introuvable. <Link to="/cours">Retour aux cours</Link></p>

  const chapter = cat.chapters.find((c) => c.id === lesson.chapter_id)
  const siblings = cat.lessons.filter((l) => l.chapter_id === lesson.chapter_id)
  const idx = siblings.findIndex((l) => l.id === id)
  const next = siblings[idx + 1]
  const prog = cat.progress[id]

  const onProgress = (t, d) => {
    const completed = prog?.completed || t / d >= 0.9
    api.saveProgress(id, { position_s: t, completed }).then(() => completed && !prog?.completed && reload())
  }
  const markDone = () => api.saveProgress(id, { position_s: prog?.position_s ?? 0, completed: !prog?.completed }).then(reload)

  return (
    <div>
      <p className="small"><Link to="/cours">← Cours</Link> · {SUBJECTS[chapter?.subject]} · {chapter?.title}</p>
      <div className="lesson-layout">
        <div className="stack">
          <VideoPlayer key={id} url={lesson.video_url} startAt={prog?.completed ? 0 : prog?.position_s ?? 0} onProgress={onProgress} />
          {prog?.position_s > 10 && !prog.completed && (
            <div className="small muted">⏯ Lecture reprise à {Math.floor(prog.position_s / 60)} min {prog.position_s % 60} s</div>
          )}
          <div className="row spread">
            <h1>{lesson.title}</h1>
            {prog?.completed && <span className="badge green">✓ Terminée</span>}
          </div>
          {lesson.description && <p className="muted">{lesson.description}</p>}
          <div className="row">
            {lesson.pdf_url && <a className="btn ghost" href={lesson.pdf_url} target="_blank" rel="noreferrer">📄 Support PDF</a>}
            <button className={`btn ${prog?.completed ? 'ghost' : 'ok'}`} onClick={markDone}>
              {prog?.completed ? 'Marquer non terminée' : '✓ Marquer comme terminée'}
            </button>
            {next && <Link className="btn" to={`/cours/${next.id}`}>Leçon suivante →</Link>}
          </div>
        </div>
        <aside className="card lesson-nav">
          <h3 style={{ marginBottom: '.5rem' }}>{chapter?.title}</h3>
          {siblings.map((l, i) => {
            const p = cat.progress[l.id]
            return (
              <Link key={l.id} to={`/cours/${l.id}`} className={l.id === id ? 'on' : ''}>
                <span className={`dot ${p?.completed ? 'done' : p ? 'half' : ''}`}>{p?.completed ? '✓' : ''}</span>
                {i + 1}. {l.title}
              </Link>
            )
          })}
        </aside>
      </div>
    </div>
  )
}
