import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'
import { SubjectTabs } from './Courses'

export default function SeriesList() {
  const [cat] = useCatalog()
  const [subject, setSubject] = useState('all')
  if (!cat) return <p className="muted">Chargement…</p>
  const chapters = cat.chapters.filter((c) => (subject === 'all' || c.subject === subject) && cat.series.some((s) => s.chapter_id === c.id))

  return (
    <div>
      <h1>Séries corrigées</h1>
      <p className="muted">{cat.done.size} série(s) faite(s) sur {cat.series.length}</p>
      <SubjectTabs value={subject} onChange={setSubject} />
      <div className="stack">
        {chapters.map((c) => (
          <section key={c.id} className="card">
            <span className="badge">{SUBJECTS[c.subject]}</span>
            <h3 style={{ marginTop: '.4rem' }}>{c.title}</h3>
            <ul className="list">
              {cat.series.filter((s) => s.chapter_id === c.id).map((s) => (
                <li key={s.id}>
                  <span className={`dot ${cat.done.has(s.id) ? 'done' : ''}`}>{cat.done.has(s.id) ? '✓' : ''}</span>
                  <Link to={`/series/${s.id}`} className="grow" style={{ color: 'inherit', fontWeight: 600 }}>{s.title}</Link>
                  <span className="badge gray">{s.kind === 'essai' ? 'Essai' : 'Questions'}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!chapters.length && <p className="muted">Aucune série pour l'instant.</p>}
      </div>
    </div>
  )
}
