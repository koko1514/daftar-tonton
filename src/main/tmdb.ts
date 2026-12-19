import type { MediaType, SearchResult, Season } from '../shared/types'
import { AppError } from './errors'
import { POSTER_PATH } from './validate'

export interface Poster { bytes: Uint8Array<ArrayBuffer>; type: string }
export interface Details { year: number | null; posterPath: string | null; seasons: Season[]; ended: boolean; countries: string[] }

type Json = Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const posterOf = (v: unknown) => (typeof v === 'string' && POSTER_PATH.test(v) ? v : null)
const yearOf = (v: unknown) => Number(/^(\d{4})-/.exec(text(v))?.[1]) || null

export class Tmdb {
  constructor(
    private getKey: () => string | null,
    private fetcher: typeof fetch = fetch,
    private apiBase = 'https://api.themoviedb.org/3',
    private imageBase = 'https://image.tmdb.org/t/p'
  ) {}

  private async request(url: string, headers: Record<string, string> = {}): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      let res: Response
      try {
        res = await this.fetcher(url, { headers, signal: AbortSignal.timeout(15_000) })
      } catch {
        // Pesan asli tidak diteruskan karena bisa memuat URL beserta API key.
        throw new AppError('Tidak bisa terhubung ke TMDB. Periksa koneksi internet.', 'OFFLINE')
      }
      if (res.status !== 429 || attempt >= 2) return res
      const wait = Number(res.headers.get('retry-after')) || attempt + 1
      await new Promise((r) => setTimeout(r, Math.min(wait, 10) * 1000))
    }
  }

  private async get(path: string, params: Record<string, string> = {}, key = this.getKey()): Promise<Json | null> {
    if (!key) throw new AppError('API key TMDB belum diisi.', 'NO_KEY')
    const query = new URLSearchParams(params)
    const headers: Record<string, string> = { accept: 'application/json' }
    // TMDB memberi dua jenis kunci: token panjang (JWT) dan API key pendek.
    if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`
    else query.set('api_key', key)
    const res = await this.request(`${this.apiBase}${path}?${query}`, headers)
    if (res.status === 401) throw new AppError('API key TMDB ditolak. Periksa lagi di Pengaturan.', 'BAD_KEY')
    if (res.status === 404) return null
    if (!res.ok) throw new AppError(`TMDB sedang bermasalah (kode ${res.status}). Coba lagi nanti.`)
    return (await res.json()) as Json
  }

  async checkKey(key: string): Promise<void> {
    await this.get('/configuration', {}, key)
  }

  async search(query: string): Promise<SearchResult[]> {
    const body = await this.get('/search/multi', { query, include_adult: 'false' })
    const results = Array.isArray(body?.results) ? (body.results as Json[]) : []
    return results.flatMap((r): SearchResult[] => {
      if ((r.media_type !== 'movie' && r.media_type !== 'tv') || typeof r.id !== 'number') return []
      const movie = r.media_type === 'movie'
      const title = text(movie ? r.title : r.name)
      if (!title) return []
      return [{
        tmdbId: r.id,
        mediaType: r.media_type,
        title,
        originalTitle: text(movie ? r.original_title : r.original_name),
        year: yearOf(movie ? r.release_date : r.first_air_date),
        posterPath: posterOf(r.poster_path)
      }]
    })
  }

  /** null berarti judul sudah tidak ada di TMDB. */
  async details(type: MediaType, id: number): Promise<Details | null> {
    const r = await this.get(`/${type}/${id}`)
    return r && {
      year: yearOf(type === 'movie' ? r.release_date : r.first_air_date),
      posterPath: posterOf(r.poster_path),
      seasons: (Array.isArray(r.seasons) ? (r.seasons as Json[]) : []).flatMap((s) =>
        Number.isInteger(s.season_number) && Number.isInteger(s.episode_count)
          ? [{ number: s.season_number as number, episodes: s.episode_count as number }] : []),
      countries: [r.origin_country, Array.isArray(r.production_countries)
        ? (r.production_countries as Json[]).map((c) => c.iso_3166_1) : []]
        .map((list) => (Array.isArray(list) ? list.filter((c): c is string => typeof c === 'string' && /^[A-Z]{2}$/.test(c)) : []))
        .find((list) => list.length) ?? [],
      ended: type === 'movie' || r.status === 'Ended' || r.status === 'Canceled'
    }
  }

  async poster(path: string, size: 'w185' | 'w500'): Promise<Poster> {
    if (!POSTER_PATH.test(path)) throw new AppError('Alamat cover tidak valid.')
    const res = await this.request(`${this.imageBase}/${size}${path}`)
    const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim()
    if (!res.ok || !type.startsWith('image/')) throw new AppError('Cover gagal diunduh.')
    return { bytes: new Uint8Array(await res.arrayBuffer()), type }
  }
}
