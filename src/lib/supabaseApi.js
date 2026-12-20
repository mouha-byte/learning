import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const sb = url ? createClient(url, import.meta.env.VITE_SUPABASE_ANON_KEY) : null

const ok = ({ data, error }) => {
  if (error) throw new Error(error.message)
  return data
}
const uid = async () => (await sb.auth.getSession()).data.session?.user?.id

export const supabaseApi = {
  mode: 'supabase',

  // ── Comptes
  async accessToken() {
    return (await sb.auth.getSession()).data.session?.access_token ?? null
  },
  async getUser() {
    return (await sb.auth.getSession()).data.session?.user ?? null
  },
  onAuthChange(cb) {
    // setTimeout : évite un blocage connu de supabase-js quand on rappelle l'API dans ce callback
    const { data } = sb.auth.onAuthStateChange((_e, s) => setTimeout(() => cb(s?.user ?? null), 0))
    return () => data.subscription.unsubscribe()
  },
  async signUp({ email, password, full_name, section, lycee }) {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { full_name, section, lycee }, emailRedirectTo: location.origin },
    })
    if (error) throw new Error(error.message)
    return { needsConfirmation: !data.session }
  },
  async signIn({ email, password }) {
    ok(await sb.auth.signInWithPassword({ email, password }))
  },
  // Le bouton Google n'apparaît que si le fournisseur est activé dans Supabase
  async googleEnabled() {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } })
    return r.ok && !!(await r.json()).external?.google
  },
  async signInWithGoogle() {
    ok(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } }))
  },
  async signOut() {
    await sb.auth.signOut()
  },
  async getProfile(id) {
    return ok(await sb.from('profiles').select('*').eq('id', id).maybeSingle())
  },
  async updateProfile(id, patch) {
    ok(await sb.from('profiles').update(patch).eq('id', id))
  },
  async listProfiles() {
    return ok(await sb.from('profiles').select('*').order('created_at', { ascending: false }))
  },

  // ── Contenus (chapters, lessons, series, lives)
  async list(table, order = 'position') {
    return ok(await sb.from(table).select('*').order(order))
  },
  async get(table, id) {
    return ok(await sb.from(table).select('*').eq('id', id).maybeSingle())
  },
  // Avec id : mise à jour des seuls champs donnés (un upsert partiel échoue sur les colonnes obligatoires comme title)
  async save(table, { id, ...fields }) {
    const q = id ? sb.from(table).update(fields).eq('id', id) : sb.from(table).insert(fields)
    return ok(await q.select().single())
  },
  async remove(table, id) {
    ok(await sb.from(table).delete().eq('id', id))
  },
  async upload(file) {
    const path = `${Date.now()}-${file.name.replace(/[^\w.-]+/g, '_')}`
    ok(await sb.storage.from('docs').upload(path, file))
    return sb.storage.from('docs').getPublicUrl(path).data.publicUrl
  },

  // ── Suivi élève
  async listProgress() {
    return ok(await sb.from('progress').select('*').eq('user_id', await uid()))
  },
  async saveProgress(lesson_id, { position_s, completed }) {
    ok(
      await sb.from('progress').upsert({
        user_id: await uid(),
        lesson_id,
        position_s: Math.floor(position_s),
        completed,
        updated_at: new Date().toISOString(),
      })
    )
  },
  async listSeriesDone() {
    return ok(await sb.from('series_done').select('*').eq('user_id', await uid()))
  },
  async setSeriesDone(series_id, done) {
    const user_id = await uid()
    if (done) ok(await sb.from('series_done').upsert({ user_id, series_id }))
    else ok(await sb.from('series_done').delete().match({ user_id, series_id }))
  },

  // ── Chat du direct
  async listMyMessages() {
    return ok(await sb.from('live_messages').select('is_question, created_at').eq('user_id', await uid()))
  },
  async listMessages(live_id) {
    const rows = ok(
      await sb.from('live_messages').select('*').eq('live_id', live_id).order('created_at', { ascending: false }).limit(200)
    )
    return rows.reverse()
  },
  async sendMessage(live_id, body, is_question) {
    ok(await sb.from('live_messages').insert({ live_id, body, is_question }))
  },
  async setAnswered(id, answered) {
    ok(await sb.from('live_messages').update({ answered }).eq('id', id))
  },
  // Temps réel (chat + état du direct) sur un seul canal.
  // Tant qu'aucun évènement n'est arrivé (table non publiée, quota de 200 connexions dépassé, réseau qui bloque),
  // on rafraîchit toutes les 5 s : une question envoyée arrive toujours.
  subscribeLive(live_id, { onMessage, onLive }) {
    const got = { msg: false, live: false }
    const poll = setInterval(() => {
      if (document.hidden) return
      if (!got.msg) onMessage()
      if (!got.live) onLive()
    }, 5000)
    const channel = sb
      .channel(`live-${live_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'live_messages', filter: `live_id=eq.${live_id}` }, (e) => {
        got.msg = true
        onMessage(e)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'lives', filter: `id=eq.${live_id}` }, () => {
        got.live = true
        onLive()
      })
      .subscribe((status) => {
        // Canal (re)connecté ou perdu : on rattrape ce qui a pu être manqué
        if (status !== 'SUBSCRIBED') got.msg = got.live = false
        else onMessage()
      })
    return () => {
      clearInterval(poll)
      sb.removeChannel(channel)
    }
  },
}
