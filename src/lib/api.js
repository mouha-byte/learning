import { supabaseApi } from './supabaseApi'
import { demoApi } from './demoApi'

// Sans clés Supabase dans .env, l'application tourne en mode démo (données dans le navigateur).
export const api = import.meta.env.VITE_SUPABASE_URL ? supabaseApi : demoApi
