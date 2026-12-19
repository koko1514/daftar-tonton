import { statSync } from 'node:fs'
import { join } from 'node:path'
import type { Title } from '../shared/types'
import type { Store } from './store'
import type { Tmdb } from './tmdb'

const DAY = 86_400_000
// TMDB melarang cache lebih dari 6 bulan. Diperbarui mulai hari ke-150, dihapus pada hari ke-180.
const REFRESH_AFTER = 150 * DAY
const EXPIRE_AFTER = 180 * DAY
// Serial yang masih berjalan bisa mendapat episode baru kapan saja.
const ONGOING_AFTER = DAY

function coverAge(store: Store, t: Title, now: number): number {
  if (t.coverSource !== 'tmdb' || !t.coverFile) return 0
  try {
    return now - statSync(join(store.coverDir, t.coverFile)).mtimeMs
  } catch {
    return Infinity
  }
}

/** Memperbarui satu judul bila perlu. Mengembalikan true bila ada perubahan. */
export async function refreshTitle(store: Store, tmdb: Tmdb, t: Title, now = Date.now()): Promise<boolean> {
  if (!t.tmdbId) return false
  const dataAge = t.tmdbFetchedAt ? now - Date.parse(t.tmdbFetchedAt) : Infinity
  const oldCover = coverAge(store, t, now)
  const needsData = dataAge >= REFRESH_AFTER
    || t.countries === null
    || (t.mediaType === 'tv' && (!t.seasons || (!t.ended && dataAge >= ONGOING_AFTER)))
  let posterPath = t.posterPath
  let changed = false
  try {
    if (needsData) {
      const d = await tmdb.details(t.mediaType, t.tmdbId)
      posterPath = d?.posterPath ?? null
      store.saveTmdb(t.id, {
        year: d?.year ?? null, posterPath, seasons: d?.seasons ?? [], ended: d?.ended ?? true, countries: d?.countries ?? [],
        fetchedAt: new Date(now).toISOString()
      })
      changed = true
    }
    if (t.coverSource === 'manual') return changed
    if (!posterPath) {
      if (t.coverFile) store.setTmdbCover(t.id, null)
    } else if (!t.coverFile || posterPath !== t.posterPath || oldCover >= REFRESH_AFTER) {
      const poster = await tmdb.poster(posterPath, 'w500')
      store.setTmdbCover(t.id, store.addCover(poster.bytes))
      changed = true
    }
  } catch {
    // Gagal (misalnya offline): dicoba lagi pada pembaruan berikutnya.
    if (!changed && t.tmdbFetchedAt && Math.max(dataAge, oldCover) >= EXPIRE_AFTER) {
      store.saveTmdb(t.id, { year: null, posterPath: null, seasons: null, ended: null, countries: null, fetchedAt: null })
      store.setTmdbCover(t.id, null)
      changed = true
    }
  }
  return changed
}

export async function refreshTitles(store: Store, tmdb: Tmdb, now = Date.now()): Promise<boolean> {
  let changed = false
  for (const t of store.list()) changed = (await refreshTitle(store, tmdb, t, now)) || changed
  return changed
}
