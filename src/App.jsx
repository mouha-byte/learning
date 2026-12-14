import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { api } from './lib/api'
import { Login, Register, Pending } from './pages/Auth'
import Home from './pages/Home'
import Courses from './pages/Courses'
import Lesson from './pages/Lesson'
import SeriesList from './pages/SeriesList'
import SeriesDetail from './pages/SeriesDetail'
import Lives from './pages/Lives'
import LiveRoom from './pages/LiveRoom'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import Manage from './pages/Manage'
import Privacy from './pages/Privacy'

export default function App() {
  const { loading, user, profile, isActive, isStaff, isAdmin } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="main muted">Chargement…</div>

  const demo = api.mode === 'demo' && (
    <div className="demo-banner">
      Mode démo : données enregistrées dans ce navigateur. <button onClick={api.reset}>Réinitialiser</button>
    </div>
  )

  if (loc.pathname === '/confidentialite') return <>{demo}<Privacy /></>

  if (!user) {
    return (
      <>
        {demo}
        <Routes>
          <Route path="/inscription" element={<Register />} />
          <Route path="*" element={<Login />} />
        </Routes>
      </>
    )
  }
  if (!isActive) return <>{demo}<Pending profile={profile} /></>

  const links = [
    ['/', '🏠', 'Accueil'],
    ['/cours', '🎬', 'Cours'],
    ['/series', '📝', 'Séries'],
    ['/directs', '🔴', 'Directs'],
    ...(isStaff ? [['/gestion', '🛠️', 'Gestion']] : []),
    ...(isAdmin ? [['/admin', '👥', 'Inscriptions']] : []),
    ['/profil', '👤', 'Profil'],
  ]
  const nav = links.map(([to, icon, label]) => (
    <NavLink key={to} to={to} end={to === '/'}>
      <span>{icon}</span>
      {label}
    </NavLink>
  ))

  return (
    <>
      {demo}
      <header className="topbar">
        <NavLink to="/" className="logo">Cap <b>Bac</b></NavLink>
        <nav className="nav">{links.map(([to, , label]) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}</nav>
      </header>
      <main className="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cours" element={<Courses />} />
          <Route path="/cours/:id" element={<Lesson />} />
          <Route path="/series" element={<SeriesList />} />
          <Route path="/series/:id" element={<SeriesDetail />} />
          <Route path="/directs" element={<Lives />} />
          <Route path="/directs/:id" element={<LiveRoom />} />
          <Route path="/profil" element={<Profile />} />
          {isStaff && <Route path="/gestion" element={<Manage />} />}
          {isAdmin && <Route path="/admin" element={<Admin />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="tabbar">{nav}</nav>
    </>
  )
}
