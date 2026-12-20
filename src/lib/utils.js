export const SUBJECTS = { histoire: 'Histoire', geographie: 'Géographie', methodologie: 'Méthodologie' }
export const SECTIONS = { eco: 'Économie et gestion', lettres: 'Lettres' }
export const ROLES = { student: 'Élève', teacher: 'Enseignant', admin: 'Administrateur' }
export const STATUSES = { pending: 'En attente', active: 'Accepté', rejected: 'Refusé', suspended: 'Suspendu' }

// Accepte un lien YouTube (watch, youtu.be, live, embed, shorts) ou un identifiant brut.
export function youtubeId(url = '') {
  const m = url.match(/(?:youtu\.be\/|v=|\/embed\/|\/live\/|\/shorts\/)([\w-]{11})/)
  return m ? m[1] : /^[\w-]{11}$/.test(url.trim()) ? url.trim() : null
}

const tz = { timeZone: 'Africa/Tunis' }
export const fmtDay = (d) => new Date(d).toLocaleDateString('fr-FR', { ...tz, weekday: 'long', day: 'numeric', month: 'long' })
export const fmtTime = (d) => new Date(d).toLocaleTimeString('fr-FR', { ...tz, hour: '2-digit', minute: '2-digit' })
export const fmtDateTime = (d) => `${fmtDay(d)} à ${fmtTime(d)}`

// Valeur pour <input type="datetime-local"> (heure locale du navigateur)
export const toLocalInput = (d) => {
  const x = new Date(d)
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

// Rappel : lien Google Agenda + fichier .ics (aucun service payant nécessaire)
const icsDate = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
export function googleCalendarUrl(live) {
  const end = new Date(new Date(live.starts_at).getTime() + live.duration_min * 60000)
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `bacademy – ${live.title}`,
    dates: `${icsDate(live.starts_at)}/${icsDate(end)}`,
    details: `Direct bacademy : ${location.origin}/directs/${live.id}`,
  })
  return `https://calendar.google.com/calendar/render?${p}`
}
export function downloadIcs(live) {
  const end = new Date(new Date(live.starts_at).getTime() + live.duration_min * 60000)
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bacademy//FR', 'BEGIN:VEVENT',
    `UID:${live.id}@capbac`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(live.starts_at)}`, `DTEND:${icsDate(end)}`,
    `SUMMARY:bacademy – ${live.title}`, `URL:${location.origin}/directs/${live.id}`,
    'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Le direct commence dans 15 min', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  a.download = 'direct-bacademy.ics'
  a.click()
}

// Statut effectif d'un direct (le prof peut le forcer, sinon on le déduit de l'heure)
export function liveState(live) {
  if (live.status === 'ended') return 'ended'
  if (live.status === 'live') return 'live'
  const start = new Date(live.starts_at).getTime()
  if (Date.now() > start + live.duration_min * 60000) return 'ended'
  return Date.now() >= start ? 'live' : 'scheduled'
}
