import { useRef } from 'react'
import { api } from '../lib/api'

// Bouton rouge + fenêtre de confirmation (<dialog> : Échap et le focus sont gérés par le navigateur)
export default function LogoutButton({ block = false }) {
  const dialog = useRef(null)
  return (
    <>
      <button type="button" className={`btn danger ${block ? 'block' : ''}`} onClick={() => dialog.current.showModal()}>
        Se déconnecter
      </button>
      <dialog ref={dialog} className="modal" aria-labelledby="logout-title" onClick={(e) => e.target === dialog.current && dialog.current.close()}>
        <div className="modal-body">
          <h2 id="logout-title">Se déconnecter ?</h2>
          <p className="muted">Vous devrez saisir à nouveau vos identifiants pour revenir.</p>
          <div className="modal-actions">
            <button type="button" className="btn ghost" autoFocus onClick={() => dialog.current.close()}>Annuler</button>
            <button type="button" className="btn end" onClick={api.signOut}>Oui, me déconnecter</button>
          </div>
        </div>
      </dialog>
    </>
  )
}
