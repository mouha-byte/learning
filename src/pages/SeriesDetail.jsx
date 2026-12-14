import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useCatalog } from '../lib/catalog'
import VideoPlayer from '../components/VideoPlayer'

export default function SeriesDetail() {
  const { id } = useParams()
  const [cat, reload] = useCatalog()
  const [shown, setShown] = useState(0) // nombre d'étapes de correction affichées
  if (!cat) return <p className="muted">Chargement…</p>
  const s = cat.series.find((x) => x.id === id)
  if (!s) return <p>Série introuvable. <Link to="/series">Retour</Link></p>
  const done = cat.done.has(id)
  const steps = s.steps || []

  return (
    <div className="stack" style={{ maxWidth: 760 }}>
      <p className="small"><Link to="/series">← Séries</Link></p>
      <div className="row spread">
        <h1>{s.title}</h1>
        {done && <span className="badge green">✓ Faite</span>}
      </div>

      <section className="card">
        <h2 style={{ marginTop: 0 }}>Énoncé</h2>
        {s.statement && <div className="statement">{s.statement}</div>}
        {s.statement_pdf_url && (
          <a className="btn ghost" style={{ marginTop: '.75rem' }} href={s.statement_pdf_url} target="_blank" rel="noreferrer">📄 Énoncé en PDF</a>
        )}
        <p className="small muted" style={{ marginTop: '.75rem' }}>Travaillez d'abord seul, puis découvrez la correction étape par étape.</p>
      </section>

      <section className="card stack">
        <div className="row spread">
          <h2 style={{ margin: 0 }}>Correction pas à pas</h2>
          <span className="small muted">{shown}/{steps.length}</span>
        </div>
        {steps.slice(0, shown).map((st, i) => (
          <div key={i} className="step">
            <h3>Étape {i + 1} · {st.title}</h3>
            <p>{st.body}</p>
          </div>
        ))}
        <div className="row">
          {shown < steps.length && (
            <button className="btn" onClick={() => setShown(shown + 1)}>{shown ? 'Étape suivante' : 'Voir la 1re étape'}</button>
          )}
          {shown < steps.length && <button className="btn ghost" onClick={() => setShown(steps.length)}>Tout afficher</button>}
        </div>
      </section>

      {s.correction_video_url && (
        <section className="stack">
          <h2>Correction en vidéo</h2>
          <VideoPlayer url={s.correction_video_url} />
        </section>
      )}

      <button className={`btn block ${done ? 'ghost' : 'ok'}`} onClick={() => api.setSeriesDone(id, !done).then(reload)}>
        {done ? 'Marquer comme non faite' : '✓ Marquer l’exercice comme fait'}
      </button>
    </div>
  )
}
