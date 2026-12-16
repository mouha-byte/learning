// PDF affiché dans la page (ordinateur) avec un lien pour l'ouvrir en plein écran (téléphone)
export default function PdfView({ url, label = 'Ouvrir le PDF' }) {
  if (!url) return <div className="pdf pdf-empty">PDF bientôt disponible</div>
  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      <iframe className="pdf" src={url} title={label} />
      <a className="btn ghost" style={{ alignSelf: 'flex-start' }} href={url} target="_blank" rel="noreferrer">{label}</a>
    </div>
  )
}
