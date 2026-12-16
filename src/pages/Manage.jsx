import { useState } from 'react'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { fmtDateTime, SUBJECTS, toLocalInput, youtubeId } from '../lib/utils'

// Formulaires de chaque type de contenu : [clé, libellé, type, options]
const FORMS = {
  chapters: {
    label: 'Chapitres',
    title: (r) => `${SUBJECTS[r.subject]} · ${r.title}`,
    empty: { subject: 'histoire', title: '', position: 1 },
    fields: [
      ['subject', 'Matière', 'select', SUBJECTS],
      ['title', 'Titre du chapitre', 'text'],
      ['position', 'Ordre', 'number'],
    ],
  },
  lessons: {
    label: 'Cours',
    title: (r) => r.title,
    empty: { chapter_id: '', title: '', pdf_url: '', position: 1 },
    fields: [
      ['chapter_id', 'Chapitre', 'chapter'],
      ['title', 'Titre de la leçon', 'text'],
      ['pdf_url', 'Cours en PDF', 'pdf'],
      ['position', 'Ordre', 'number'],
    ],
  },
  series: {
    label: 'Séries',
    title: (r) => r.title,
    empty: { chapter_id: '', title: '', statement_pdf_url: '', correction_pdf_url: '', position: 1 },
    fields: [
      ['chapter_id', 'Chapitre', 'chapter'],
      ['title', 'Titre', 'text'],
      ['statement_pdf_url', 'Énoncé en PDF', 'pdf'],
      ['correction_pdf_url', 'Réponses en PDF (facultatif)', 'pdf'],
      ['position', 'Ordre', 'number'],
    ],
  },
  lives: {
    label: 'Directs',
    order: 'starts_at',
    title: (r) => `${r.title} · ${fmtDateTime(r.starts_at)}`,
    empty: { title: '', description: '', starts_at: new Date(Date.now() + 86400e3).toISOString(), duration_min: 60, replay_url: '', status: 'scheduled' },
    fields: [
      ['title', 'Titre', 'text'],
      ['description', 'Description', 'textarea'],
      ['starts_at', 'Date et heure', 'datetime'],
      ['duration_min', 'Durée (min)', 'number'],
      ['replay_url', 'Lien YouTube du replay (rempli automatiquement à la fin du direct)', 'video'],
    ],
  },
}

function Field({ field, value, onChange, chapters }) {
  const [key, label, type, options] = field
  const [busy, setBusy] = useState(false)
  if (type === 'select' || type === 'chapter') {
    const opts = type === 'chapter' ? Object.fromEntries(chapters.map((c) => [c.id, `${SUBJECTS[c.subject]} · ${c.title}`])) : options
    return (
      <label>{label}
        <select required value={value} onChange={(e) => onChange(e.target.value)}>
          {type === 'chapter' && <option value="">— Choisir —</option>}
          {Object.entries(opts).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
    )
  }
  if (type === 'textarea') return <label>{label}<textarea value={value} onChange={(e) => onChange(e.target.value)} /></label>
  if (type === 'number') return <label>{label}<input type="number" value={value} onChange={(e) => onChange(+e.target.value)} /></label>
  if (type === 'datetime')
    return <label>{label}<input type="datetime-local" required value={toLocalInput(value)} onChange={(e) => onChange(new Date(e.target.value).toISOString())} /></label>
  if (type === 'video')
    return (
      <label>{label}
        <input type="url" placeholder="https://youtu.be/…" value={value} onChange={(e) => onChange(e.target.value)} />
        <span className="small muted" style={{ fontWeight: 400 }}>
          {value && !youtubeId(value) ? 'Lien YouTube non reconnu.' : ''}
        </span>
      </label>
    )
  if (type === 'pdf')
    return (
      <label>{label}
        <div className="row" style={{ marginTop: '.3rem' }}>
          <input type="file" accept="application/pdf" style={{ flex: 1, margin: 0 }} disabled={busy}
            onChange={async (e) => {
              const file = e.target.files[0]
              if (!file) return
              setBusy(true)
              try { onChange(await api.upload(file)) } catch (err) { alert(err.message) }
              setBusy(false)
            }} />
          {busy && <span className="small muted">Envoi…</span>}
        </div>
        {value && <a className="small" href={value} target="_blank" rel="noreferrer">Voir le PDF actuel</a>}
      </label>
    )
  return <label>{label}<input required={key === 'title'} value={value} onChange={(e) => onChange(e.target.value)} /></label>
}

export default function Manage() {
  const [table, setTable] = useState('lessons')
  const [editing, setEditing] = useState(null)
  const [msg, setMsg] = useState('')
  const cfg = FORMS[table]
  const [rows, reload] = useData(() => api.list(table, cfg.order), [table])
  const [chapters, reloadChapters] = useData(() => api.list('chapters'))

  const switchTo = (t) => (setTable(t), setEditing(null), setMsg(''))
  const save = async (e) => {
    e.preventDefault()
    try {
      await api.save(table, editing)
      setEditing(null)
      setMsg('Enregistré et publié')
      reload()
      if (table === 'chapters') reloadChapters()
    } catch (err) {
      setMsg('Erreur : ' + err.message)
    }
  }
  const remove = async (r) => {
    if (!confirm(`Supprimer « ${cfg.title(r)} » ?${table === 'chapters' ? ' Ses cours et séries seront aussi supprimés.' : ''}`)) return
    await api.remove(table, r.id)
    reload()
  }

  return (
    <div>
      <h1>Gestion des contenus</h1>
      <p className="muted">Ajoutez cours, séries et directs : ils sont visibles immédiatement par les élèves acceptés.</p>
      <div className="tabs">
        {Object.entries(FORMS).map(([k, v]) => <button key={k} className={table === k ? 'on' : ''} onClick={() => switchTo(k)}>{v.label}</button>)}
      </div>
      {msg && <div className={`alert ${msg.startsWith('Erreur') ? '' : 'ok'}`}>{msg}</div>}

      {editing ? (
        <form className="card" onSubmit={save} style={{ maxWidth: 680 }}>
          <h2 style={{ marginTop: 0 }}>{editing.id ? 'Modifier' : 'Ajouter'} · {cfg.label}</h2>
          {cfg.fields.map((f) => (
            <Field key={f[0]} field={f} chapters={chapters || []} value={editing[f[0]] ?? ''} onChange={(v) => setEditing({ ...editing, [f[0]]: v })} />
          ))}
          <div className="row">
            <button className="btn">Enregistrer</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Annuler</button>
          </div>
        </form>
      ) : (
        <div className="card" style={{ padding: '.25rem 1rem' }}>
          <div className="row spread" style={{ padding: '.6rem 0' }}>
            <b>{rows?.length ?? '…'} élément(s)</b>
            <button className="btn sm" onClick={() => (setMsg(''), setEditing({ ...cfg.empty }))}>Ajouter</button>
          </div>
          <ul className="list" style={{ borderTop: '1px solid var(--line)' }}>
            {rows?.map((r) => (
              <li key={r.id}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{cfg.title(r)}</div>
                  {r.chapter_id && <div className="small muted">{chapters?.find((c) => c.id === r.chapter_id)?.title}</div>}
                </div>
                <button className="btn sm ghost" onClick={() => (setMsg(''), setEditing({ ...r }))}>Modifier</button>
                <button className="btn sm danger" onClick={() => remove(r)}>Supprimer</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
