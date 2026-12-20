import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCatalog } from '../lib/catalog'
import { useData } from '../lib/useData'
import { fmtTime } from '../lib/utils'
import PageHead from '../components/PageHead'
import Loading from '../components/Loading'

// Date locale au format AAAA-MM-JJ
const key = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7))
const label = (d, options) => d.toLocaleDateString('fr-FR', options)

// Organisation de la semaine : les directs programmés + les révisions que l'élève planifie.
// Le planning est gardé sur cet appareil (rien à ajouter dans la base).
export default function Week() {
  const { profile } = useAuth()
  const store = `bacademy-semaine-${profile.id}`
  const [tasks, setTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem(store)) || [] } catch { return [] }
  })
  const [start, setStart] = useState(() => monday(new Date()))
  const [adding, setAdding] = useState(null) // jour en cours d'ajout
  const [text, setText] = useState('')
  const [cat] = useCatalog()
  const [lives] = useData(() => api.list('lives', 'starts_at'), [], 'lives')
  if (!cat || !lives) return <Loading />

  const update = (next) => {
    setTasks(next)
    localStorage.setItem(store, JSON.stringify(next))
  }
  const items = [
    ...cat.lessons.map((l) => ({ title: l.title, to: `/cours/${l.id}` })),
    ...cat.series.map((s) => ({ title: s.title, to: `/series/${s.id}` })),
  ]
  const add = (e) => {
    e.preventDefault()
    const title = text.trim()
    if (!title) return
    const known = items.find((i) => i.title === title)
    update([...tasks, { id: crypto.randomUUID(), day: adding, title, to: known?.to, done: false }])
    setText('')
    setAdding(null)
  }

  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  const week = tasks.filter((t) => days.some((d) => key(d) === t.day))
  const done = week.filter((t) => t.done).length
  const today = key(new Date())

  return (
    <div className="stack appear" style={{ maxWidth: 720 }}>
      <PageHead title="Ma semaine" subtitle="Directs et révisions, jour par jour" value={`${done}/${week.length}`} label="révisions faites" />
      <div className="row spread">
        <button className="btn sm ghost" onClick={() => setStart(addDays(start, -7))}>Précédente</button>
        <b className="small">{label(start, { day: 'numeric', month: 'short' })} – {label(days[6], { day: 'numeric', month: 'short' })}</b>
        <button className="btn sm ghost" onClick={() => setStart(addDays(start, 7))}>Suivante</button>
      </div>

      <div className="card">
        <div className="row spread small">
          <span>{week.length ? `${done} / ${week.length} révisions faites` : 'Ajoutez vos révisions jour par jour.'}</span>
        </div>
        <div className="bar"><i style={{ width: `${week.length ? (done / week.length) * 100 : 0}%` }} /></div>
      </div>

      <datalist id="contenus">{items.map((i) => <option key={i.to} value={i.title} />)}</datalist>

      {days.map((d) => {
        const k = key(d)
        const dayLives = lives.filter((l) => key(new Date(l.starts_at)) === k)
        return (
          <section key={k} className={`card day ${k === today ? 'today' : ''}`}>
            <div className="row spread">
              <h3 style={{ textTransform: 'capitalize', margin: 0 }}>{label(d, { weekday: 'long', day: 'numeric' })}</h3>
              <button className="btn sm ghost" onClick={() => (setAdding(adding === k ? null : k), setText(''))}>{adding === k ? 'Annuler' : 'Ajouter'}</button>
            </div>
            <ul className="list">
              {dayLives.map((l) => (
                <li key={l.id}>
                  <span className="badge red">Direct {fmtTime(l.starts_at)}</span>
                  <Link className="grow small" to={`/directs/${l.id}`}>{l.title}</Link>
                </li>
              ))}
              {tasks.filter((t) => t.day === k).map((t) => (
                <li key={t.id} className={t.done ? 'task done' : 'task'}>
                  <input type="checkbox" checked={t.done} aria-label={`Fait : ${t.title}`} onChange={() => update(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))} />
                  {t.to ? <Link className="grow small" to={t.to}>{t.title}</Link> : <span className="grow small">{t.title}</span>}
                  <button className="btn sm ghost" aria-label={`Retirer : ${t.title}`} onClick={() => update(tasks.filter((x) => x.id !== t.id))}>Retirer</button>
                </li>
              ))}
            </ul>
            {adding === k && (
              <form className="row" onSubmit={add}>
                <input type="text" list="contenus" autoFocus maxLength={120} placeholder="Leçon, série ou note…" value={text} onChange={(e) => setText(e.target.value)} style={{ flex: 1, margin: 0, width: 'auto', minWidth: 0 }} />
                <button className="btn sm">OK</button>
              </form>
            )}
          </section>
        )
      })}
      <p className="small muted">Ce planning est enregistré sur cet appareil seulement.</p>
    </div>
  )
}
