// Mode démo : tout est stocké dans le navigateur (localStorage). Actif tant que les clés Supabase ne sont pas renseignées.
const KEY = 'capbac-demo-v1'
const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('capbac-demo') : null
const listeners = new Set()
const id = () => crypto.randomUUID()
const now = () => new Date().toISOString()
const inHours = (h) => new Date(Date.now() + h * 3600e3).toISOString()

function seed() {
  const users = [
    ['admin@capbac.tn', 'Admin Cap Bac', 'admin', 'active'],
    ['prof@capbac.tn', 'Mme Ben Salah', 'teacher', 'active'],
    ['eleve@capbac.tn', 'Yassine Trabelsi', 'student', 'active'],
    ['attente@capbac.tn', 'Amira Gharbi', 'student', 'pending'],
  ].map(([email, full_name, role, status]) => ({
    id: id(), email, password: 'demo1234', full_name, role, status,
    section: role === 'student' ? 'eco' : null, lycee: 'Lycée Pilote de Tunis', created_at: now(),
  }))
  const ch = (subject, title, position) => ({ id: id(), subject, title, position })
  const chapters = [
    ch('histoire', 'Le monde après la Seconde Guerre mondiale', 1),
    ch('histoire', 'La Tunisie de l’indépendance à nos jours', 2),
    ch('geographie', 'La mondialisation et ses acteurs', 3),
    ch('geographie', 'L’économie tunisienne', 4),
    ch('methodologie', 'Rédiger l’essai', 5),
  ]
  const lesson = (c, title, position, description) => ({
    id: id(), chapter_id: chapters[c].id, title, description, video_url: '', pdf_url: '', position,
  })
  const lessons = [
    lesson(0, 'La guerre froide : origines et blocs', 1, 'Les deux blocs, la doctrine Truman et le plan Marshall.'),
    lesson(0, 'La décolonisation', 2, 'Causes, formes et étapes de la décolonisation.'),
    lesson(1, 'La construction de l’État national', 1, 'Les réformes de 1956 à 1970.'),
    lesson(2, 'Les firmes transnationales', 1, 'Rôle des FTN dans la mondialisation.'),
    lesson(3, 'Les secteurs de l’économie tunisienne', 1, 'Agriculture, industrie, services.'),
    lesson(4, 'Analyser le sujet et construire le plan', 1, 'Repérer les mots-clés, la problématique et le plan.'),
    lesson(4, 'Rédiger l’introduction', 2, 'Amorce, problématique, annonce du plan.'),
  ]
  const series = [
    {
      id: id(), chapter_id: chapters[0].id, kind: 'essai', position: 1,
      title: 'Essai : la bipolarisation du monde (1947-1962)',
      statement: 'Montrez comment le monde s’est divisé en deux blocs entre 1947 et 1962.',
      statement_pdf_url: '', correction_pdf_url: '', correction_video_url: '',
      steps: [
        { title: 'Analyser le sujet', body: 'Bornes : 1947 (doctrine Truman) – 1962 (crise de Cuba). Mot-clé : bipolarisation.' },
        { title: 'Introduction', body: 'Amorce sur la fin de la guerre, problématique, annonce du plan en deux parties.' },
        { title: 'Partie I : la formation des blocs', body: 'Doctrine Truman, plan Marshall, doctrine Jdanov, Kominform.' },
        { title: 'Partie II : les crises', body: 'Blocus de Berlin, guerre de Corée, crise de Cuba.' },
        { title: 'Conclusion', body: 'Bilan et ouverture sur la détente.' },
      ],
    },
    {
      id: id(), chapter_id: chapters[2].id, kind: 'questions', position: 1,
      title: 'Questions : les acteurs de la mondialisation',
      statement: '1) Définissez une FTN.\n2) Citez deux pôles de la Triade.\n3) Expliquez le rôle de l’OMC.',
      statement_pdf_url: '', correction_pdf_url: '', correction_video_url: '',
      steps: [
        { title: 'Question 1', body: 'Entreprise qui a son siège dans un pays et des filiales dans plusieurs autres.' },
        { title: 'Question 2', body: 'Amérique du Nord, Union européenne, Asie de l’Est.' },
        { title: 'Question 3', body: 'L’OMC fixe les règles du commerce mondial et règle les différends.' },
      ],
    },
  ]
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
  return { users, chapters, lessons, series, lives, progress: [], series_done: [], live_messages: [] }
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
