// PDF affiché dans la page (ordinateur) avec un lien pour l'ouvrir en plein écran (téléphone)
export default function PdfView({ url, label = 'Ouvrir le PDF' }) {
  if (!url) return <div className="pdf pdf-empty">PDF bientôt disponible</div>
  const phone = matchMedia('(pointer: coarse) and (max-width: 760px)').matches
  return (
    <div className="stack" style={{ gap: '.6rem' }}>
      {!phone && <iframe className="pdf" src={url} title={label} loading="lazy" />}
      <a className={phone ? 'btn block' : 'btn ghost'} style={phone ? undefined : { alignSelf: 'flex-start' }} href={url} target="_blank" rel="noreferrer">{label}</a>
    </div>
  )
}
