// Silhouette de page pendant le chargement
export default function Loading() {
  return (
    <div className="skeleton" role="status" aria-label="Chargement">
      <div className="sk sk-title" />
      <div className="sk" />
      <div className="sk" />
      <div className="sk" />
    </div>
  )
}
