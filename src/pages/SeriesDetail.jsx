import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useCatalog } from '../lib/catalog'
import PdfView from '../components/PdfView'
import Loading from '../components/Loading'

export default function SeriesDetail() {
  const { id } = useParams()
  const [cat, reload] = useCatalog()
  const [showAnswers, setShowAnswers] = useState(false)
  if (!cat) return <Loading />
  const s = cat.series.find((x) => x.id === id)
  if (!s) return <p>Série introuvable. <Link to="/series">Retour</Link></p>
  const done = cat.done.has(id)

  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <p className="small"><Link to="/series">Séries</Link></p>
      <div className="row spread">
        <h1>{s.title}</h1>
        {done && <span className="badge green">Faite</span>}
      </div>

      <section className="card stack">
        <h2 style={{ margin: 0 }}>Énoncé</h2>
        {s.statement && !s.statement_pdf_url && <div className="statement">{s.statement}</div>}
        {(s.statement_pdf_url || !s.statement) && <PdfView url={s.statement_pdf_url} label="Ouvrir l’énoncé en PDF" />}
      </section>

      {s.correction_pdf_url && (
        <section className="card stack">
          <div className="row spread">
            <h2 style={{ margin: 0 }}>Correction</h2>
            <button className="btn sm ghost" onClick={() => setShowAnswers(!showAnswers)}>
              {showAnswers ? 'Masquer la correction' : 'Voir la correction'}
            </button>
          </div>
          {showAnswers ? (
            <PdfView url={s.correction_pdf_url} label="Ouvrir la correction en PDF" />
          ) : (
            <p className="small muted" style={{ margin: 0 }}>Travaillez d’abord seul, puis comparez avec la correction.</p>
          )}
        </section>
      )}

      <button className={`btn block ${done ? 'ghost' : 'ok'}`} onClick={() => api.setSeriesDone(id, !done).then(reload)}>
        {done ? 'Marquer comme non faite' : 'Marquer l’exercice comme fait'}
      </button>
    </div>
  )
}
