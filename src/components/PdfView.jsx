import { lazy, Suspense } from 'react'

const PdfPages = lazy(() => import('./PdfPages')) // le lecteur n'est téléchargé que sur les pages avec un PDF

// PDF lu directement dans l'application, avec un lien vers le fichier d'origine
export default function PdfView({ url, label = 'Ouvrir le PDF' }) {
  if (!url) return <div className="pdf pdf-empty">PDF bientôt disponible</div>
  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      <Suspense fallback={<div className="pdf pdf-empty">Chargement du PDF…</div>}>
        <PdfPages url={url} />
      </Suspense>
      <a className="btn ghost pdf-open" href={url} target="_blank" rel="noreferrer" aria-label={`${label} en plein écran`}>Voir le PDF en plein écran</a>
    </div>
  )
}
