// En-tête coloré d'une page : titre, sous-titre et chiffre clé facultatif
export default function PageHead({ title, subtitle, value, label, children }) {
  return (
    <header className="pagehead">
      <div className="pagehead-text">
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {children}
      </div>
      {value != null && (
        <div className="pagehead-figure">
          <b>{value}</b>
          <span>{label}</span>
        </div>
      )}
    </header>
  )
}
