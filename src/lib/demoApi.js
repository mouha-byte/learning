import content from './demoContent.json'
// Mode démo : tout est stocké dans le navigateur (localStorage). Actif tant que les clés Supabase ne sont pas renseignées.
const KEY = 'capbac-demo-v2'
const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('capbac-demo') : null
const listeners = new Set()
const id = () => crypto.randomUUID()
const now = () => new Date().toISOString()
const inHours = (h) => new Date(Date.now() + h * 3600e3).toISOString()

function seed() {
  const users = [
    ['admin@capbac.tn', 'Admin bacademy', 'admin', 'active'],
    ['prof@capbac.tn', 'Mme Ben Salah', 'teacher', 'active'],
    ['eleve@capbac.tn', 'Yassine Trabelsi', 'student', 'active'],
    ['attente@capbac.tn', 'Amira Gharbi', 'student', 'pending'],
  ].map(([email, full_name, role, status]) => ({
    id: id(), email, password: 'demo1234', full_name, role, status,
    section: role === 'student' ? 'eco' : null, lycee: 'Lycée Pilote de Tunis', created_at: now(),
  }))
  const chapters = content.chapters.map((c) => ({ id: id(), ...c }))
  const inChapter = ({ chapter, ...row }) => ({ id: id(), chapter_id: chapters[chapter].id, ...row })
  const lessons = content.lessons.map((l) => ({ video_url: '', ...inChapter(l) }))
  const series = content.series.map((x) => ({ statement: '', correction_video_url: '', steps: [], ...inChapter(x) }))
  const lives = [
    {
      id: id(), title: 'Méthodologie : réussir l’introduction', description: 'Questions-réponses en direct.',
      starts_at: inHours(0.5), duration_min: 60, stream_url: '', replay_url: '', status: 'scheduled',
    },
    {
      id: id(), title: 'Révision : la guerre froide', description: 'Synthèse du chapitre 1.',
      starts_at: inHours(26), duration_min: 60, stream_url: '', replay_url: '', status: 'scheduled',
    },
    {
      id: id(), title: 'La décolonisation en 1 heure', description: 'Direct terminé.',
      starts_at: inHours(-48), duration_min: 60, stream_url: '', replay_url: '', status: 'ended',
    },
  ]
  // Activité de test : les statistiques du profil ne sont pas vides
  const [admin, teacher, student] = users
  const daysAgo = (d) => inHours(-24 * d)
  const progress = [[student, 4], [admin, 2]].flatMap(([u, n]) =>
    lessons.slice(0, n).map((l, i) => ({ user_id: u.id, lesson_id: l.id, position_s: 0, completed: true, updated_at: daysAgo(i + 1) })))
  const series_done = [[student, 2], [admin, 1]].flatMap(([u, n]) =>
    series.slice(0, n).map((x, i) => ({ user_id: u.id, series_id: x.id, done_at: daysAgo(i + 2) })))
  const live_messages = [
    [student, 'Bonjour madame !', false],
    [student, 'Quelle est la date de la conférence de Bandung ?', true],
    [teacher, 'Bandung : avril 1955.', false],
  ].map(([u, body, is_question]) => ({
    id: id(), live_id: lives[2].id, user_id: u.id, author_name: u.full_name, author_role: u.role,
    body, is_question, answered: is_question, created_at: daysAgo(2),
  }))
  return { users, chapters, lessons, series, lives, progress, series_done, live_messages }
}

const load = () => JSON.parse(localStorage.getItem(KEY) || 'null') || seed()
let db = load()
const persist = (event) => {
  localStorage.setItem(KEY, JSON.stringify(db))
  if (event) {
    bus?.postMessage(event)
    listeners.forEach((l) => l(event))
  }
}
bus?.addEventListener('message', (e) => {
  db = load()
  listeners.forEach((l) => l(e.data))
})
// Session propre à chaque onglet : on peut être enseignant dans un onglet et élève dans un autre
const session = () => sessionStorage.getItem('capbac-demo-session')
const setSession = (v) => (v ? sessionStorage.setItem('capbac-demo-session', v) : sessionStorage.removeItem('capbac-demo-session'))
const wait = () => new Promise((r) => setTimeout(r, 120))
const me = () => db.users.find((u) => u.id === session())
const strip = ({ password, ...u }) => u
const authCbs = new Set()

export const demoApi = {
  mode: 'demo',
  reset() {
    localStorage.removeItem(KEY)
    location.reload()
  },

  async accessToken() {
    return null // la diffusion depuis le navigateur demande Supabase + Cloudflare
  },
  async getUser() {
    const u = me()
    return u ? { id: u.id, email: u.email } : null
  },
  onAuthChange(cb) {
    authCbs.add(cb)
    return () => authCbs.delete(cb)
  },
  async signUp({ email, password, full_name, section, lycee }) {
    await wait()
    if (db.users.some((u) => u.email === email)) throw new Error('Un compte existe déjà avec cet e-mail.')
    const u = { id: id(), email, password, full_name, section, lycee, role: 'student', status: 'pending', created_at: now() }
    db.users.push(u)
    setSession(u.id)
    persist()
    authCbs.forEach((cb) => cb({ id: u.id, email }))
    return { needsConfirmation: false }
  },
  async signIn({ email, password }) {
    await wait()
    const u = db.users.find((x) => x.email === email && x.password === password)
    if (!u) throw new Error('E-mail ou mot de passe incorrect.')
    setSession(u.id)
    persist()
    authCbs.forEach((cb) => cb({ id: u.id, email }))
  },
  async googleEnabled() {
    return false // pas de connexion Google sans Supabase
  },
  async signOut() {
    setSession(null)
    persist()
    authCbs.forEach((cb) => cb(null))
  },
  async getProfile(uid) {
    const u = db.users.find((x) => x.id === uid)
    return u ? strip(u) : null
  },
  async updateProfile(uid, patch) {
    const u = db.users.find((x) => x.id === uid)
    const isAdmin = me()?.role === 'admin'
    const { role, status, ...safe } = patch
    Object.assign(u, safe, isAdmin ? { ...(role && { role }), ...(status && { status }) } : {})
    persist()
  },
  async listProfiles() {
    return [...db.users].reverse().map(strip)
  },

  async list(table, order = 'position') {
    await wait()
    return structuredClone(db[table]).sort((a, b) => (a[order] > b[order] ? 1 : -1))
  },
  async get(table, rowId) {
    return structuredClone(db[table].find((r) => r.id === rowId) ?? null)
  },
  async save(table, row) {
    const existing = row.id && db[table].find((r) => r.id === row.id)
    const saved = existing ? Object.assign(existing, row) : { id: id(), created_at: now(), ...row }
    if (!existing) db[table].push(saved)
    persist({ table, id: saved.id })
    return structuredClone(saved)
  },
  async remove(table, rowId) {
    db[table] = db[table].filter((r) => r.id !== rowId)
    persist()
  },
  async upload(file) {
    alert('Mode démo : le fichier n’est pas envoyé en ligne (lien temporaire). Branchez Supabase pour un vrai dépôt.')
    return URL.createObjectURL(file)
  },

  async listProgress() {
    return db.progress.filter((p) => p.user_id === session())
  },
  async saveProgress(lesson_id, { position_s, completed }) {
    const row = db.progress.find((p) => p.user_id === session() && p.lesson_id === lesson_id)
    const data = { position_s: Math.floor(position_s), completed, updated_at: now() }
    if (row) Object.assign(row, data)
    else db.progress.push({ user_id: session(), lesson_id, ...data })
    persist()
  },
  async listSeriesDone() {
    return db.series_done.filter((p) => p.user_id === session())
  },
  async setSeriesDone(series_id, done) {
    db.series_done = db.series_done.filter((p) => !(p.user_id === session() && p.series_id === series_id))
    if (done) db.series_done.push({ user_id: session(), series_id, done_at: now() })
    persist()
  },

  async listMyMessages() {
    return structuredClone(db.live_messages.filter((m) => m.user_id === session()))
  },
  async listMessages(live_id) {
    return structuredClone(db.live_messages.filter((m) => m.live_id === live_id))
  },
  async sendMessage(live_id, body, is_question) {
    const u = me()
    db.live_messages.push({
      id: id(), live_id, user_id: u.id, author_name: u.full_name, author_role: u.role,
      body, is_question, answered: false, created_at: now(),
    })
    persist({ table: 'live_messages', live_id })
  },
  async setAnswered(msgId, answered) {
    const m = db.live_messages.find((x) => x.id === msgId)
    m.answered = answered
    persist({ table: 'live_messages', live_id: m.live_id })
  },
  subscribeLive(live_id, { onMessage, onLive }) {
    const l = (e) => {
      if (e?.table === 'live_messages' && e.live_id === live_id) onMessage()
      if (e?.table === 'lives' && e.id === live_id) onLive()
    }
    listeners.add(l)
    return () => listeners.delete(l)
  },
}
