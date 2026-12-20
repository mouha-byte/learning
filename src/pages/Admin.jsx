import { useState } from 'react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/useData'
import { ROLES, SECTIONS, STATUSES } from '../lib/utils'
import Avatar from '../components/Avatar'
import Loading from '../components/Loading'

const COLORS = { pending: 'amber', active: 'green', rejected: 'red', suspended: 'red' }

export default function Admin() {
  const { profile: me } = useAuth()
  const [users, reload] = useData(() => api.listProfiles(), [], 'profiles')
  const [filter, setFilter] = useState('pending')
  if (!users) return <Loading />

  const set = (u, patch) => api.updateProfile(u.id, patch).then(reload)
  const shown = users.filter((u) => filter === 'all' || u.status === filter)
  const count = (s) => users.filter((u) => u.status === s).length

  return (
    <div>
      <h1>Inscriptions</h1>
      <p className="muted">{count('pending')} en attente · objectif : traiter sous 24 h</p>
      <div className="tabs">
        {['pending', 'active', 'suspended', 'rejected', 'all'].map((s) => (
          <button key={s} className={filter === s ? 'on' : ''} onClick={() => setFilter(s)}>
            {s === 'all' ? `Tous (${users.length})` : `${STATUSES[s]} (${count(s)})`}
          </button>
        ))}
      </div>
      <div className="card stack" style={{ padding: '.25rem 1rem' }}>
        <ul className="list">
          {shown.map((u) => (
            <li key={u.id} style={{ flexWrap: 'wrap' }}>
              <Avatar src={u.avatar_url} name={u.full_name} />
              <div className="grow" style={{ minWidth: 180 }}>
                <div style={{ fontWeight: 600 }}>{u.full_name || '—'} <span className={`badge ${COLORS[u.status]}`}>{STATUSES[u.status]}</span></div>
                <div className="small muted">
                  {u.email} · {u.section ? SECTIONS[u.section] : '—'} · {u.lycee || '—'} · inscrit le {new Date(u.created_at).toLocaleDateString('fr-FR')}
                </div>
              </div>
              {u.id !== me.id && (
                <div className="row" style={{ gap: '.4rem' }}>
                  <select value={u.role} onChange={(e) => set(u, { role: e.target.value })} style={{ width: 'auto', margin: 0, padding: '.35rem .5rem' }}>
                    {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  {u.status !== 'active' && <button className="btn sm ok" onClick={() => set(u, { status: 'active' })}>{u.status === 'pending' ? 'Accepter' : 'Réactiver'}</button>}
                  {u.status === 'pending' && <button className="btn sm danger" onClick={() => set(u, { status: 'rejected' })}>Refuser</button>}
                  {u.status === 'active' && <button className="btn sm danger" onClick={() => set(u, { status: 'suspended' })}>Suspendre</button>}
                </div>
              )}
            </li>
          ))}
          {!shown.length && <li className="muted small">Aucun compte.</li>}
        </ul>
      </div>
    </div>
  )
}
