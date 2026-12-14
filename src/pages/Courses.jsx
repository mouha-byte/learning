import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'

export function SubjectTabs({ value, onChange }) {
  return (
    <div className="tabs">
      {[['all', 'Tout'], ...Object.entries(SUBJECTS)].map(([k, v]) => (
        <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{v}</button>
      ))}
    </div>
  )
}

export default function Courses() {
  const [cat] = useCatalog()
  const [subject, setSubject] = useState('all')
  if (!cat) return <p className="muted">Chargement…</p>
  const chapters = cat.chapters.filter((c) => subject === 'all' || c.subject === subject)

  return (
    <div>
      <h1>Cours</h1>
      <p className="muted">Histoire et Géographie · méthodologie de l'essai</p>
      <SubjectTabs value={subject} onChange={setSubject} />
      <div className="stack">
        {chapters.map((c) => {
          const lessons = cat.lessons.filter((l) => l.chapter_id === c.id)
          const done = lessons.filter((l) => cat.progress[l.id]?.completed).length
          return (
            <section key={c.id} className="card">
              <div className="row spread">
                <div>
                  <span className="badge">{SUBJECTS[c.subject]}</span>
                  <h3 style={{ marginTop: '.4rem' }}>{c.title}</h3>
                </div>
                <span className="small muted">{done}/{lessons.length} terminées</span>
              </div>
              <ul className="list" style={{ marginTop: '.4rem' }}>
                {lessons.map((l) => {
                  const p = cat.progress[l.id]
                  return (
                    <li key={l.id}>
                      <span className={`dot ${p?.completed ? 'done' : p ? 'half' : ''}`}>{p?.completed ? '✓' : ''}</span>
                      <Link to={`/cours/${l.id}`} className="grow" style={{ color: 'inherit' }}>
                        <div style={{ fontWeight: 600 }}>{l.title}</div>
                        {l.description && <div className="small muted">{l.description}</div>}
                      </Link>
                      {l.pdf_url && <span className="badge gray">PDF</span>}
                    </li>
                  )
                })}
                {!lessons.length && <li className="muted small">Aucune leçon pour l'instant.</li>}
              </ul>
            </section>
          )
        })}
        {!chapters.length && <p className="muted">Aucun chapitre.</p>}
      </div>
    </div>
  )
}
