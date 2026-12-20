// Logo bacademy : version compacte (barre du haut) ou complète (connexion, inscription)
export default function Logo({ full = false }) {
  if (full) return <img className="logo-full" src="/logo.png" width="240" height="175" alt="bacademy – Apprendre. Réussir. Ton bac." />
  return (
    <>
      <img className="logo-mark" src="/logo-mark.png" width="34" height="34" alt="" />
      <span><b>bac</b>ademy</span>
    </>
  )
}
