import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ROLES, SECTIONS } from '../lib/utils'
import ProfileStats from '../components/ProfileStats'

export default function Profile() {
  const { profile, user, refresh } = useAuth()
  const [f, setF] = useState({ full_name: profile.full_name, section: profile.section || 'eco', lycee: profile.lycee || '' })
  const [msg, setMsg] = useState('')
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })

  const save = async (e) => {
    e.preventDefault()
    await api.updateProfile(profile.id, f)
    await refresh()
    setMsg('Profil enregistré.')
  }

  return (
    <div className="stack">
      <h1>Mon profil</h1>
      <div className="stack" style={{ maxWidth: 520 }}>
      <h2>Mes informations</h2>
      <form className="card" onSubmit={save}>
        {msg && <div className="alert ok">{msg}</div>}
        <p className="small muted">{user.email} · <span className="badge">{ROLES[profile.role]}</span></p>
        <label>Nom et prénom<input required {...bind('full_name')} /></label>
        <label>
          Section
          <select {...bind('section')}>
            {Object.entries(SECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Lycée<input {...bind('lycee')} /></label>
        <button className="btn">Enregistrer</button>
      </form>
      <div className="row">
        <button className="btn ghost" onClick={api.signOut}>Se déconnecter</button>
        <Link to="/confidentialite" className="small">Confidentialité</Link>
      </div>
      </div>
      <h2>Mes statistiques</h2>
      <ProfileStats profile={profile} />
    </div>
  )
}
