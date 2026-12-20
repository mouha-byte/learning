import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { SECTIONS, STATUSES } from '../lib/utils'
import Avatar, { googlePhoto } from '../components/Avatar'

function useForm(initial) {
  const [f, setF] = useState(initial)
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }) })
  return [f, bind]
}

function GoogleButton() {
  const [enabled, setEnabled] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    api.googleEnabled().then(setEnabled).catch(() => {})
  }, [])
  if (!enabled) return null
  return (
    <div className="stack" style={{ marginTop: '.75rem', textAlign: 'center' }}>
      {err && <div className="alert">{err}</div>}
      <button type="button" className="btn ghost block" onClick={() => api.signInWithGoogle().catch((e) => setErr(e.message))}>
        Continuer avec Google
      </button>
      <p className="small muted">
        En continuant avec Google, vous acceptez la <Link to="/confidentialite" target="_blank">politique de confidentialité</Link>.
        Si vous avez moins de 18 ans, votre parent ou tuteur légal doit avoir donné son accord.
      </p>
    </div>
  )
}

export function Login() {
  const [f, bind] = useForm({ email: '', password: '' })
  // Au retour de Google, une erreur éventuelle est dans l'adresse
  const [err, setErr] = useState(() => new URLSearchParams(location.search).get('error_description') || '')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await api.signIn(f)
    } catch (e) {
      setErr(e.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect.' : e.message)
      setBusy(false)
    }
  }

  return (
    <div className="main">
      <div className="auth">
        <span className="logo">Cap <b>Bac</b></span>
        <form className="card" onSubmit={submit}>
          <h1>Connexion</h1>
          <p className="muted">Cours, séries corrigées et directs d'Histoire-Géographie.</p>
          {err && <div className="alert">{err}</div>}
          <label>E-mail<input type="email" required autoComplete="email" {...bind('email')} /></label>
          <label>Mot de passe<input type="password" required autoComplete="current-password" {...bind('password')} /></label>
          <button className="btn block" disabled={busy}>{busy ? 'Connexion…' : 'Se connecter'}</button>
          <GoogleButton />
          <p className="small muted" style={{ marginTop: '1rem', textAlign: 'center' }}>
            Pas encore de compte ? <Link to="/inscription">S'inscrire</Link>
          </p>
        </form>
        {api.mode === 'demo' && (
          <div className="card small" style={{ marginTop: '1rem' }}>
            <b>Comptes de démo</b> (mot de passe <code>demo1234</code>) :<br />
            admin@capbac.tn · prof@capbac.tn · eleve@capbac.tn · attente@capbac.tn
          </div>
        )}
      </div>
    </div>
  )
}

export function Register() {
  const [f, bind] = useForm({ full_name: '', email: '', password: '', section: 'eco', lycee: '', consent: false })
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    if (f.password.length < 8) return setErr('Le mot de passe doit contenir au moins 8 caractères.')
    setBusy(true)
    setErr('')
    try {
      const { consent, ...data } = f
      const r = await api.signUp(data)
      if (r.needsConfirmation) setDone(true)
      else navigate('/')
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  if (done)
    return (
      <div className="main">
        <div className="auth card">
          <h1>Vérifiez votre e-mail</h1>
          <p>Nous vous avons envoyé un lien de confirmation. Ensuite, un administrateur validera votre compte (sous 24 h).</p>
          <Link to="/" className="btn block">Retour à la connexion</Link>
        </div>
      </div>
    )

  return (
    <div className="main">
      <div className="auth">
        <span className="logo">Cap <b>Bac</b></span>
        <form className="card" onSubmit={submit}>
          <h1>Inscription</h1>
          <p className="muted small">Votre compte sera activé après validation par un administrateur.</p>
          {err && <div className="alert">{err}</div>}
          <label>Nom et prénom<input required {...bind('full_name')} /></label>
          <label>E-mail<input type="email" required autoComplete="email" {...bind('email')} /></label>
          <label>Mot de passe (8 caractères min.)<input type="password" required autoComplete="new-password" {...bind('password')} /></label>
          <div className="form-grid">
            <label>
              Section
              <select {...bind('section')}>
                {Object.entries(SECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label>Lycée<input required {...bind('lycee')} /></label>
          </div>
          <label className="check">
            <input type="checkbox" required checked={f.consent} onChange={bind('consent').onChange} />
            <span className="small">
              J'accepte la <Link to="/confidentialite" target="_blank">politique de confidentialité</Link>. Si j'ai moins
              de 18 ans, mon parent ou tuteur légal a donné son accord.
            </span>
          </label>
          <button className="btn block" disabled={busy}>{busy ? 'Envoi…' : 'Créer mon compte'}</button>
          <GoogleButton />
          <p className="small muted" style={{ marginTop: '1rem', textAlign: 'center' }}>
            Déjà inscrit ? <Link to="/">Se connecter</Link>
          </p>
        </form>
      </div>
    </div>
  )
}

export function Complete({ profile }) {
  const { refresh, user } = useAuth()
  const [f, bind] = useForm({ full_name: profile.full_name || '', section: 'eco', lycee: profile.lycee || '', consent: false })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const { consent, ...data } = f
      await api.updateProfile(profile.id, data)
      await refresh()
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }

  return (
    <div className="main">
      <form className="auth card" onSubmit={submit}>
        <div className="identity">
          <Avatar src={profile.avatar_url || googlePhoto(user)} name={f.full_name} size={76} />
          <h1>Complétez votre inscription</h1>
          <p className="muted small">Encore quelques informations avant la validation de votre compte.</p>
        </div>
        {err && <div className="alert">{err}</div>}
        <label>Nom et prénom<input required {...bind('full_name')} /></label>
        <label>
          Section
          <select {...bind('section')}>
            {Object.entries(SECTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label>Lycée<input required {...bind('lycee')} /></label>
        <label className="check">
          <input type="checkbox" required checked={f.consent} onChange={bind('consent').onChange} />
          <span className="small">
            J'accepte la <Link to="/confidentialite" target="_blank">politique de confidentialité</Link>. Si j'ai moins
            de 18 ans, mon parent ou tuteur légal a donné son accord.
          </span>
        </label>
        <button className="btn block" disabled={busy}>{busy ? 'Envoi…' : 'Terminer mon inscription'}</button>
        <button type="button" className="btn ghost block" style={{ marginTop: '.5rem' }} onClick={api.signOut}>Se déconnecter</button>
      </form>
    </div>
  )
}

export function Pending({ profile }) {
  const { refresh } = useAuth()
  const status = profile?.status ?? 'pending'
  const text = {
    pending: 'Votre inscription a bien été reçue. Un administrateur va la vérifier (en général sous 24 h).',
    rejected: 'Votre inscription a été refusée. Contactez votre établissement pour plus d’informations.',
    suspended: 'Votre compte est suspendu. Contactez l’administrateur.',
  }[status]
  return (
    <div className="main">
      <div className="auth card">
        <span className="badge amber">{STATUSES[status]}</span>
        <h1 style={{ marginTop: '.6rem' }}>Bonjour {profile?.full_name?.split(' ')[0] || ''}</h1>
        <p>{text}</p>
        <div className="row">
          <button className="btn" onClick={refresh}>Actualiser</button>
          <button className="btn ghost" onClick={api.signOut}>Se déconnecter</button>
        </div>
      </div>
    </div>
  )
}
