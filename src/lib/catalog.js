import { api } from './api'
import { useData } from './useData'

// Tout le catalogue + l'avancement de l'élève en un seul chargement (volumes V1 modestes)
export function useCatalog() {
  return useData(async () => {
    const [chapters, lessons, series, progress, done] = await Promise.all([
      api.list('chapters'), api.list('lessons'), api.list('series'), api.listProgress(), api.listSeriesDone(),
    ])
    return {
      chapters, lessons, series,
      progress: Object.fromEntries(progress.map((p) => [p.lesson_id, p])),
      done: new Set(done.map((d) => d.series_id)),
    }
  }, [], 'catalog')
}
