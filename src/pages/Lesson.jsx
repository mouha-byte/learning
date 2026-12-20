import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'
import PdfView from '../components/PdfView'
import Loading from '../components/Loading'

export default function Lesson() {
  const { id } = useParams()
  const [cat, reload] = useCatalog()
  if (!cat) return <Loading />
  const lesson = cat.lessons.find((l) => l.id === id)
  if (!lesson) return <p>Leçon introuvable. <Link to="/cours">Retour aux cours</Link></p>

  const chapter = cat.chapters.find((c) => c.id === lesson.chapter_id)
  const siblings = cat.lessons.filter((l) => l.chapter_id === lesson.chapter_id)
  const next = siblings[siblings.findIndex((l) => l.id === id) + 1]
  const done = cat.progress[id]?.completed
  const toggleDone = () => api.saveProgress(id, { position_s: 0, completed: !done }).then(reload)

  return (
    <div>
      <p className="small"><Link to="/cours">Cours</Link> · {SUBJECTS[chapter?.subject]} · {chapter?.title}</p>
      <div className="lesson-layout">
        <div className="stack">
          <div className="row spread">
            <h1>{lesson.title}</h1>
            {done && <span className="badge green">Terminée</span>}
          </div>
          {lesson.description && <p className="muted">{lesson.description}</p>}
          <PdfView url={lesson.pdf_url} label="Ouvrir le cours en PDF" />
          <div className="lesson-actions">
            <button className={`btn ${done ? 'ghost' : 'ok'}`} onClick={toggleDone}>
              {done ? 'Marquer non terminée' : '✓ Marquer comme terminée'}
            </button>
            {next && <Link className="btn" to={`/cours/${next.id}`}>Leçon suivante →</Link>}
          </div>
        </div>
        <aside className="card lesson-nav">
          <h3 style={{ marginBottom: '.5rem' }}>{chapter?.title}</h3>
          {siblings.map((l, i) => (
            <Link key={l.id} to={`/cours/${l.id}`} className={l.id === id ? 'on' : ''}>
              <span className={`dot ${cat.progress[l.id]?.completed ? 'done' : ''}`} />
              {i + 1}. {l.title}
            </Link>
          ))}
        </aside>
      </div>
    </div>
  )
}
