import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { toLocalInput } from '../lib/utils'

// Administrateur : créer un direct depuis la page Directs, pour tout de suite ou pour plus tard.
export default function NewLive({ onCreated }) {
  const navigate = useNavigate()
  const dialog = useRef(null)
  const [f, setF] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })

  const open = () => {
    setF({ title: '', when: toLocalInput(new Date(Date.now() + 86400e3).toISOString()), duration_min: 60 })
    setErr('')
    dialog.current.showModal()
  }
  const submit = async (e) => {
    e.preventDefault()
    const now = e.nativeEvent.submitter?.value !== 'later'
    setBusy(true)
    setErr('')
    try {
      const live = await api.save('lives', {
        title: f.title.trim(), description: '', replay_url: '', status: 'scheduled',
        starts_at: (now ? new Date() : new Date(f.when)).toISOString(), duration_min: +f.duration_min || 60,
      })
      dialog.current.close()
      // La salle démarre la caméra toute seule quand on arrive avec « start »
      if (now) navigate(`/directs/${live.id}`, { state: { start: true } })
      else onCreated()
    } catch (e2) {
      setErr(e2.message)
    }
    setBusy(false)
  }

  return (
    <>
      <button type="button" className="btn" onClick={open}>Nouveau direct</button>
      <dialog ref={dialog} className="modal">
        {f && (
          <form className="modal-body" onSubmit={submit}>
            <h2>Nouveau direct</h2>
            <label>Titre<input type="text" required pattern=".*\S.*" {...bind('title')} /></label>
            <label>Durée (min)<input type="number" min="5" {...bind('duration_min')} /></label>
            <button className="btn ok block" value="now" disabled={busy}>Démarrer maintenant</button>
            <label style={{ marginTop: '1rem' }}>Ou programmer le<input type="datetime-local" {...bind('when')} /></label>
            {err && <div className="alert">{err}</div>}
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => dialog.current.close()}>Annuler</button>
              <button className="btn" value="later" disabled={busy || !f.when}>Programmer</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}
