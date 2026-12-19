import type { Season, Title } from './types'

type Position = Pick<Title, 'season' | 'episode' | 'seasons'>

/** Season biasa; season 0 di TMDB berisi episode spesial. */
export const regularSeasons = (seasons: Season[] | null): Season[] =>
  (seasons ?? []).filter((s) => s.number > 0 && s.episodes > 0).sort((a, b) => a.number - b.number)

/** Jumlah episode pada season yang sedang diikuti, atau null bila tidak diketahui. */
export function episodeCount(seasons: Season[] | null, season: number | null): number | null {
  const regular = regularSeasons(seasons)
  if (season === null) return regular.length === 1 ? regular[0]!.episodes : null
  return (seasons ?? []).find((s) => s.number === season && s.episodes > 0)?.episodes ?? null
}

/**
 * Posisi berikutnya, atau null bila semua episode sudah ditonton. Setelah season habis, hasilnya
 * episode 0 di season berikutnya, sehingga pengguna memilih lanjut dulu sebelum menambah episode.
 */
export function nextEpisode(t: Position): { season: number | null; episode: number } | null {
  const regular = regularSeasons(t.seasons)
  let season = t.season
  let episode = t.episode ?? 0
  if (!regular.length) return { season, episode: episode + 1 }
  if (season === null) {
    // Tanpa nomor season, episode dianggap dihitung terus dari awal serial.
    let i = 0
    while (i < regular.length - 1 && episode > regular[i]!.episodes) episode -= regular[i++]!.episodes
    season = regular[i]!.number
  }
  const count = episodeCount(t.seasons, season)
  if (count === null || episode < count) return { season, episode: episode + 1 }
  const following = regular.find((s) => s.number > season)
  return following ? { season: following.number, episode: 0 } : null
}

/** Total serial, misalnya "8 season, 73 episode". Kosong bila tidak diketahui. */
export function totalText(seasons: Season[] | null): string {
  const regular = regularSeasons(seasons)
  const total = regular.reduce((sum, s) => sum + s.episodes, 0)
  if (!total) return ''
  return regular.length > 1 ? `${regular.length} season, ${total} episode` : `${total} episode`
}

/** Posisi terakhir, misalnya "Season 1, Episode 4 dari 10". Kosong bila belum mulai. */
export function progressText(t: Position): string {
  const regular = regularSeasons(t.seasons)
  const count = episodeCount(t.seasons, t.season)
  const single = regular.length === 1 && t.season === regular[0]!.number && t.episode !== null
  return [
    t.season !== null && !single && `Season ${t.season}`,
    t.episode !== null && `Episode ${t.episode}${count === null ? '' : ` dari ${count}`}`
  ].filter(Boolean).join(', ')
}

/** Jumlah episode yang sudah ditonton dari seluruh serial, atau null bila tidak bisa dihitung. */
export function watchedCount(t: Position): { watched: number; total: number } | null {
  const regular = regularSeasons(t.seasons)
  const total = regular.reduce((sum, s) => sum + s.episodes, 0)
  if (!total || (t.season !== null && !regular.some((s) => s.number === t.season))) return null
  const before = t.season === null ? 0
    : regular.filter((s) => s.number < t.season!).reduce((sum, s) => sum + s.episodes, 0)
  return { watched: Math.min(before + (t.episode ?? 0), total), total }
}
