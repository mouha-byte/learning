import { NavLink } from 'react-router-dom'

// Barre du bas sur téléphone : le direct est au centre. La gestion (admin) est dans le profil.
const ICONS = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  book: <path d="M12 6c-2-1.5-5-2-8-1v14c3-1 6-.5 8 1 2-1.5 5-2 8-1V5c-3-1-6-.5-8 1zm0 0v14" />,
  live: <><circle cx="12" cy="12" r="2.5" /><path d="M7.5 7.5a6.4 6.4 0 000 9m9-9a6.4 6.4 0 010 9M4.6 4.6a10.5 10.5 0 000 14.8m14.8-14.8a10.5 10.5 0 010 14.8" /></>,
  series: <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />,
  week: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4M8 15l2.5 2.5L16 13" /></>,
}

const TABS = [
  ['/', 'Accueil', 'home'],
  ['/cours', 'Cours', 'book'],
  ['/directs', 'Direct', 'live'],
  ['/series', 'Séries', 'series'],
  ['/semaine', 'Semaine', 'week'],
]

export default function TabBar() {
  return (
    <nav className="tabbar">
      {TABS.map(([to, label, icon]) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `${icon === 'live' ? 'center' : ''} ${isActive ? 'active' : ''}`}>
          <span className="ico">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[icon]}</svg>
          </span>
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
