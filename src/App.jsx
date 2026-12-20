import { lazy, Suspense } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { api } from './lib/api'
import { Login, Register, Pending, Complete } from './pages/Auth'
import Home from './pages/Home'
import Courses from './pages/Courses'
import Lesson from './pages/Lesson'
import SeriesList from './pages/SeriesList'
import SeriesDetail from './pages/SeriesDetail'
import Lives from './pages/Lives'
import Privacy from './pages/Privacy'
import Loading from './components/Loading'
import TabBar from './components/TabBar'
import Logo from './components/Logo'
import Avatar, { googlePhoto } from './components/Avatar'

const LiveRoom = lazy(() => import('./pages/LiveRoom'))
const Profile = lazy(() => import('./pages/Profile'))
const Week = lazy(() => import('./pages/Week'))
const Admin = lazy(() => import('./pages/Admin'))
const Manage = lazy(() => import('./pages/Manage'))

export default function App() {
  const { loading, user, profile, isActive, isAdmin } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="main"><Loading /></div>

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
  // Compte créé avec Google : la section et le lycée restent à demander
  if (profile?.role === 'student' && !profile.section && ['pending', 'active'].includes(profile.status)) {
    return <>{demo}<Complete profile={profile} /></>
  }
  if (!isActive) return <>{demo}<Pending profile={profile} /></>

  // La gestion des contenus et des inscriptions est réservée à l'administrateur
  const links = [
    ['/', 'Accueil'],
    ['/cours', 'Cours'],
    ['/series', 'Séries'],
    ['/directs', 'Directs'],
    ['/semaine', 'Semaine'],
    ...(isAdmin ? [['/gestion', 'Gestion'], ['/admin', 'Inscriptions']] : []),
    ['/profil', 'Profil'],
  ]
  const nav = links.map(([to, label]) => (
    <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>
  ))

  return (
    <>
      {demo}
      <header className="topbar">
        <NavLink to="/" className="logo"><Logo /></NavLink>
        <nav className="nav">{nav}</nav>
        <NavLink to="/profil" className="top-profile only-phone" aria-label="Mon profil">
          <Avatar src={profile.avatar_url || googlePhoto(user)} name={profile.full_name} size={36} />
        </NavLink>
      </header>
      <main className="main">
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cours" element={<Courses />} />
          <Route path="/cours/:id" element={<Lesson />} />
          <Route path="/series" element={<SeriesList />} />
          <Route path="/series/:id" element={<SeriesDetail />} />
          <Route path="/directs" element={<Lives />} />
          <Route path="/directs/:id" element={<LiveRoom />} />
          <Route path="/semaine" element={<Week />} />
          <Route path="/profil" element={<Profile />} />
          {isAdmin && <Route path="/gestion" element={<Manage />} />}
          {isAdmin && <Route path="/admin" element={<Admin />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <TabBar />
    </>
  )
}
