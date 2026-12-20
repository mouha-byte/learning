import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { toAvatar } from '../lib/photo'
import { ROLES, SECTIONS } from '../lib/utils'
import Avatar, { googlePhoto } from '../components/Avatar'
import ProfileStats from '../components/ProfileStats'

export default function Profile() {
  const { profile, user, refresh, isAdmin } = useAuth()
  const [f, setF] = useState({ full_name: profile.full_name, section: profile.section || 'eco', lycee: profile.lycee || '' })
  const [msg, setMsg] = useState(null) // { text, error }
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const google = googlePhoto(user)
  const photo = profile.avatar_url || google

  const update = async (patch, text) => {
    setMsg(null)
    try {
      await api.updateProfile(profile.id, patch)
      await refresh()
      setMsg({ text })
    } catch (e) {
      setMsg({ error: true, text: /avatar_url/.test(e.message) ? 'La photo n’est pas encore activée sur la base (script 006_photo_profil.sql).' : e.message })
    }
  }
  const save = (e) => (e.preventDefault(), update(f, 'Profil enregistré.'))
  const importPhoto = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    try {
      await update({ avatar_url: await toAvatar(file) }, 'Photo mise à jour.')
    } catch (err) {
      setMsg({ error: true, text: err.message })
    }
  }

  return (
    <div className="stack">
      <h1>Mon profil</h1>
      {msg && <div className={`alert ${msg.error ? '' : 'ok'}`} role="status">{msg.text}</div>}
      <div className="profile">
        <div className="stack">
          <section className="card identity">
            <Avatar src={photo} name={profile.full_name} size={104} />
            <h2 style={{ margin: 0 }}>{profile.full_name}</h2>
            <div className="small muted">{user.email}</div>
            <span className="badge">{ROLES[profile.role]}</span>
            <div className="row">
              <label className="btn sm ghost file-btn">
                Importer une photo
                <input type="file" accept="image/*" onChange={importPhoto} />
              </label>
              {google && profile.avatar_url && profile.avatar_url !== google && (
                <button type="button" className="btn sm ghost" onClick={() => update({ avatar_url: google }, 'Photo Google rétablie.')}>Photo Google</button>
              )}
            </div>
          </section>

          {isAdmin && (
            <div className="row only-phone">
              <Link className="btn ghost" style={{ flex: 1 }} to="/gestion">Gestion</Link>
              <Link className="btn ghost" style={{ flex: 1 }} to="/admin">Inscriptions</Link>
            </div>
          )}

          <form className="card" onSubmit={save}>
            <h3 style={{ marginBottom: '.75rem' }}>Mes informations</h3>
            <label>Nom et prénom<input required {...bind('full_name')} /></label>
            <label>
              Section
              <select {...bind('section')}>
                {Object.entries(SECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label>Lycée<input {...bind('lycee')} /></label>
            <button className="btn block">Enregistrer</button>
          </form>

          <div className="row spread">
            <button className="btn ghost" onClick={api.signOut}>Se déconnecter</button>
            <Link to="/confidentialite" className="small">Confidentialité</Link>
          </div>
        </div>

        <div>
          <h2>Mes statistiques</h2>
          <ProfileStats profile={profile} />
        </div>
      </div>
    </div>
  )
}
