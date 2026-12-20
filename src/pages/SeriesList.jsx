import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalog } from '../lib/catalog'
import { SUBJECTS } from '../lib/utils'
import { SubjectTabs } from './Courses'
import PageHead from '../components/PageHead'
import Loading from '../components/Loading'

export default function SeriesList() {
  const [cat] = useCatalog()
  const [subject, setSubject] = useState('all')
  if (!cat) return <Loading />
  const chapters = cat.chapters.filter((c) => (subject === 'all' || c.subject === subject) && cat.series.some((s) => s.chapter_id === c.id))

  return (
    <div className="appear">
      <PageHead title="Séries corrigées" subtitle="Travaillez seul, puis comparez avec la correction" value={`${cat.done.size}/${cat.series.length}`} label="séries faites" />
      <SubjectTabs value={subject} onChange={setSubject} />
      <div className="stack">
        {chapters.map((c) => (
          <section key={c.id} className={`card chapter s-${c.subject}`}>
            <span className="chip">{SUBJECTS[c.subject]}</span>
            <h3>{c.title}</h3>
            <ul className="rows">
              {cat.series.filter((x) => x.chapter_id === c.id).map((x, i) => {
                const finished = cat.done.has(x.id)
                return (
                  <li key={x.id}>
                    <Link to={`/series/${x.id}`} className="item">
                      <span className={`num ${finished ? 'done' : ''}`}>{finished ? '✓' : i + 1}</span>
                      <span className="grow">
                        <b>{x.title}</b>
                        <span className="small muted">{x.kind === 'questions' ? 'Questions' : 'Essai'}{x.correction_pdf_url ? ' · corrigé disponible' : ''}</span>
                      </span>
                      <span className="chevron" aria-hidden="true">›</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {!chapters.length && <p className="muted">Aucune série pour l'instant.</p>}
      </div>
    </div>
  )
}
