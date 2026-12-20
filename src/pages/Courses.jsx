import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'
import PageHead from '../components/PageHead'
import Loading from '../components/Loading'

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
  if (!cat) return <Loading />
  const chapters = cat.chapters.filter((c) => subject === 'all' || c.subject === subject)

  const done = cat.lessons.filter((l) => cat.progress[l.id]?.completed).length
  return (
    <div className="appear">
      <PageHead title="Cours" subtitle="Histoire, géographie et méthodologie de l'essai" value={`${done}/${cat.lessons.length}`} label="leçons terminées" />
      <SubjectTabs value={subject} onChange={setSubject} />
      <div className="stack">
        {chapters.map((c) => {
          const lessons = cat.lessons.filter((l) => l.chapter_id === c.id)
          const ok = lessons.filter((l) => cat.progress[l.id]?.completed).length
          return (
            <section key={c.id} className={`card chapter s-${c.subject}`}>
              <div className="row spread">
                <span className="chip">{SUBJECTS[c.subject]}</span>
                <span className="small muted">{ok}/{lessons.length} terminées</span>
              </div>
              <h3>{c.title}</h3>
              <div className="bar"><i style={{ width: `${lessons.length ? (ok / lessons.length) * 100 : 0}%` }} /></div>
              <ul className="rows">
                {lessons.map((l, i) => {
                  const finished = cat.progress[l.id]?.completed
                  return (
                    <li key={l.id}>
                      <Link to={`/cours/${l.id}`} className="item">
                        <span className={`num ${finished ? 'done' : ''}`} aria-label={finished ? 'Terminée' : undefined}>{finished ? '✓' : i + 1}</span>
                        <span className="grow">
                          <b>{l.title}</b>
                          {l.description && <span className="small muted">{l.description}</span>}
                        </span>
                        <span className="chevron" aria-hidden="true">›</span>
                      </Link>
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
