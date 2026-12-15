import { useState } from 'react'
import { api } from '../lib/api'
import { useData } from '../lib/useData'
import { fmtDateTime, SUBJECTS, toLocalInput, youtubeId } from '../lib/utils'

const VIDEO_HELP = 'Lien YouTube (vidéo « Non répertoriée ») ou lien .mp4 / .m3u8'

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
    empty: { chapter_id: '', title: '', description: '', video_url: '', pdf_url: '', position: 1 },
    fields: [
      ['chapter_id', 'Chapitre', 'chapter'],
      ['title', 'Titre de la leçon', 'text'],
      ['description', 'Résumé', 'textarea'],
      ['video_url', 'Vidéo', 'video'],
      ['pdf_url', 'Support PDF', 'pdf'],
      ['position', 'Ordre', 'number'],
    ],
  },
  series: {
    label: 'Séries',
    title: (r) => r.title,
    empty: { chapter_id: '', title: '', kind: 'essai', statement: '', statement_pdf_url: '', steps: [], correction_video_url: '', position: 1 },
    fields: [
      ['chapter_id', 'Chapitre', 'chapter'],
      ['title', 'Titre', 'text'],
      ['kind', 'Type', 'select', { essai: 'Sujet d’essai', questions: 'Questions' }],
      ['statement', 'Énoncé', 'textarea'],
      ['statement_pdf_url', 'Énoncé en PDF', 'pdf'],
      ['steps', 'Correction pas à pas', 'steps'],
      ['correction_video_url', 'Correction en vidéo', 'video'],
      ['position', 'Ordre', 'number'],
    ],
  },
  lives: {
    label: 'Directs',
    order: 'starts_at',
    title: (r) => `${r.title} · ${fmtDateTime(r.starts_at)}`,
    empty: { title: '', description: '', starts_at: new Date(Date.now() + 86400e3).toISOString(), duration_min: 60, stream_url: '', replay_url: '', status: 'scheduled' },
    fields: [
      ['title', 'Titre', 'text'],
      ['description', 'Description', 'textarea'],
      ['starts_at', 'Date et heure', 'datetime'],
      ['duration_min', 'Durée (min)', 'number'],
      ['stream_url', 'Lien du direct YouTube (facultatif : trouvé dans la salle via « Connecter YouTube »)', 'video'],
      ['replay_url', 'Lien du replay (facultatif : sinon la vidéo du direct)', 'video'],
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
          {value && !youtubeId(value) && !/\.(mp4|m3u8|webm)/.test(value) ? '⚠️ Lien non reconnu. ' : ''}{VIDEO_HELP}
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
        {value && <a className="small" href={value} target="_blank" rel="noreferrer">PDF actuel ↗</a>}
      </label>
    )
  if (type === 'steps') {
    const steps = value || []
    const upd = (i, patch) => onChange(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)))
    return (
      <div style={{ marginBottom: '.75rem' }}>
        <b className="small">{label}</b>
        {steps.map((s, i) => (
          <div key={i} className="card" style={{ marginTop: '.5rem', padding: '.75rem' }}>
            <div className="row spread"><b className="small">Étape {i + 1}</b>
              <button type="button" className="btn sm danger" onClick={() => onChange(steps.filter((_, j) => j !== i))}>Supprimer</button>
            </div>
            <label>Titre<input value={s.title} onChange={(e) => upd(i, { title: e.target.value })} /></label>
            <label style={{ margin: 0 }}>Contenu<textarea value={s.body} onChange={(e) => upd(i, { body: e.target.value })} /></label>
          </div>
        ))}
        <button type="button" className="btn sm ghost" style={{ marginTop: '.5rem' }} onClick={() => onChange([...steps, { title: '', body: '' }])}>+ Ajouter une étape</button>
      </div>
    )
  }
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
      setMsg('Enregistré et publié ✓')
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
            <button className="btn sm" onClick={() => (setMsg(''), setEditing({ ...cfg.empty }))}>+ Ajouter</button>
          </div>
          <ul className="list" style={{ borderTop: '1px solid var(--line)' }}>
            {rows?.map((r) => (
              <li key={r.id}>
                <div className="grow">
                  <div style={{ fontWeight: 600 }}>{cfg.title(r)}</div>
                  {r.chapter_id && <div className="small muted">{chapters?.find((c) => c.id === r.chapter_id)?.title}</div>}
                </div>
                <button className="btn sm ghost" onClick={() => (setMsg(''), setEditing({ ...r }))}>Modifier</button>
                <button className="btn sm danger" onClick={() => remove(r)}>✕</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
