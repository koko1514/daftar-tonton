import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Season, Title, TitleInput } from '../shared/types'
import { AppError } from './errors'
import { COVER_FILE } from './validate'

export const DB_FILE = 'daftar-tonton.db'
export const COVER_DIR = 'covers'

const SELECT = `SELECT id, title, year, media_type AS mediaType, status, season, episode,
  stopped_at AS stoppedAt, notes, region, pinned, countries, tmdb_id AS tmdbId, poster_path AS posterPath, cover_path AS coverFile, cover_source AS coverSource,
  tmdb_fetched_at AS tmdbFetchedAt, seasons, ended, created_at AS createdAt, updated_at AS updatedAt FROM titles`

type Row = Omit<Title, 'seasons' | 'ended' | 'pinned' | 'countries'>
  & { seasons: string | null; ended: number | null; pinned: number; countries: string | null }
const toTitle = (row: Row): Title => ({
  ...row,
  seasons: row.seasons === null ? null : (JSON.parse(row.seasons) as Season[]),
  ended: row.ended === null ? null : row.ended === 1,
  pinned: row.pinned === 1,
  countries: row.countries === null ? null : (JSON.parse(row.countries) as string[])
})

export class Store {
  private db: DatabaseSync
  readonly coverDir: string

  constructor(readonly dir: string) {
    this.coverDir = join(dir, COVER_DIR)
    mkdirSync(this.coverDir, { recursive: true })
    this.db = new DatabaseSync(join(dir, DB_FILE))
    this.db.exec(`CREATE TABLE IF NOT EXISTS titles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      year INTEGER,
      media_type TEXT NOT NULL CHECK (media_type IN ('movie','tv')),
      status TEXT NOT NULL CHECK (status IN ('watching','planned','completed')),
      season INTEGER,
      episode INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      tmdb_id INTEGER,
      poster_path TEXT,
      cover_path TEXT,
      cover_source TEXT CHECK (cover_source IN ('tmdb','manual')),
      tmdb_fetched_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS titles_tmdb ON titles (media_type, tmdb_id) WHERE tmdb_id IS NOT NULL;`)
    // Kolom yang ditambahkan setelah versi 1.1.0.
    const columns = new Set(this.db.prepare('PRAGMA table_info(titles)').all().map((c) => c.name))
    if (!columns.has('seasons')) this.db.exec('ALTER TABLE titles ADD COLUMN seasons TEXT')
    if (!columns.has('stopped_at')) this.db.exec('ALTER TABLE titles ADD COLUMN stopped_at INTEGER')
    if (!columns.has('region')) this.db.exec('ALTER TABLE titles ADD COLUMN region TEXT')
    if (!columns.has('countries')) this.db.exec('ALTER TABLE titles ADD COLUMN countries TEXT')
    if (!columns.has('pinned')) this.db.exec('ALTER TABLE titles ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0')
    if (!columns.has('ended')) this.db.exec('ALTER TABLE titles ADD COLUMN ended INTEGER')
  }

  close(): void { this.db.close() }

  /** Menyalin database secara utuh walau sedang dipakai, lalu mengembalikan nama cover yang dipakai. */
  snapshot(file: string): string[] {
    this.db.prepare('VACUUM INTO ?').run(file)
    return this.list().flatMap((t) => t.coverFile ?? [])
  }

  list(): Title[] {
    return (this.db.prepare(`${SELECT} ORDER BY updated_at DESC`).all() as unknown as Row[]).map(toTitle)
  }

  get(id: string): Title {
    const row = this.db.prepare(`${SELECT} WHERE id = ?`).get(id) as unknown as Row | undefined
    if (!row) throw new AppError('Judul ini sudah tidak ada di daftar.')
    return toTitle(row)
  }

  create(input: TitleInput): Title {
    if (input.tmdb) {
      const same = this.db.prepare('SELECT title FROM titles WHERE media_type = ? AND tmdb_id = ?')
        .get(input.mediaType, input.tmdb.id) as { title: string } | undefined
      if (same) throw new AppError(`"${same.title}" sudah ada di daftar Anda.`)
    }
    const manual = input.cover.kind === 'file' ? this.requireCover(input.cover.name) : null
    const id = randomUUID()
    const now = new Date().toISOString()
    this.db.prepare(`INSERT INTO titles (id, title, year, media_type, status, season, episode, notes, tmdb_id,
      poster_path, cover_path, cover_source, tmdb_fetched_at, created_at, updated_at, stopped_at, region, pinned)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, input.title, input.year, input.mediaType, input.status, input.season, input.episode, input.notes,
        input.tmdb?.id ?? null, input.tmdb?.posterPath ?? null, manual, manual && 'manual',
        input.tmdb ? now : null, now, now, input.stoppedAt, input.region, Number(input.pinned))
    return this.get(id)
  }

  /** Identitas TMDB tidak diubah lewat sini; hanya isi yang bisa diedit pengguna. */
  update(id: string, input: TitleInput): Title {
    const old = this.get(id)
    const mediaType = old.tmdbId ? old.mediaType : input.mediaType
    const tv = mediaType === 'tv'
    const season = tv ? input.season : null
    const episode = tv ? input.episode : null
    // Penanda menit milik episode yang sedang ditonton, jadi tidak berlaku lagi setelah pindah episode.
    const moved = season !== old.season || episode !== old.episode
    const stoppedAt = moved && input.stoppedAt === old.stoppedAt ? null : input.stoppedAt
    let { coverFile, coverSource } = old
    if (input.cover.kind === 'file') [coverFile, coverSource] = [this.requireCover(input.cover.name), 'manual']
    // Tanpa manual, cover TMDB (bila ada) akan diunduh kembali.
    if (input.cover.kind === 'none') [coverFile, coverSource] = [null, null]
    this.db.prepare(`UPDATE titles SET title = ?, year = ?, media_type = ?, status = ?, season = ?, episode = ?,
      notes = ?, stopped_at = ?, region = ?, pinned = ?, cover_path = ?, cover_source = ?, updated_at = ? WHERE id = ?`)
      .run(input.title, input.year, mediaType, input.status, season, episode,
        input.notes, stoppedAt, input.region, Number(input.pinned), coverFile, coverSource, new Date().toISOString(), id)
    if (old.coverFile && old.coverFile !== coverFile) this.deleteCover(old.coverFile)
    return this.get(id)
  }

  remove(id: string): void {
    const old = this.get(id)
    this.db.prepare('DELETE FROM titles WHERE id = ?').run(id)
    if (old.coverFile) this.deleteCover(old.coverFile)
  }

  /** Menyimpan hasil pembaruan TMDB tanpa menyentuh isian pengguna. */
  saveTmdb(id: string, data: Pick<Title, 'year' | 'posterPath' | 'seasons' | 'ended' | 'countries'> & { fetchedAt: string | null }): void {
    this.db.prepare('UPDATE titles SET year = ?, poster_path = ?, seasons = ?, ended = ?, countries = ?, tmdb_fetched_at = ? WHERE id = ?')
      .run(data.year, data.posterPath, data.seasons && JSON.stringify(data.seasons),
        data.ended === null ? null : Number(data.ended),
        data.countries && JSON.stringify(data.countries), data.fetchedAt, id)
  }

  setTmdbCover(id: string, file: string | null): void {
    const row = this.list().find((t) => t.id === id)
    // Judul bisa terhapus atau diberi cover manual selama unduhan berjalan.
    if (!row || row.coverSource === 'manual') {
      if (file) this.deleteCover(file)
      return
    }
    this.db.prepare('UPDATE titles SET cover_path = ?, cover_source = ? WHERE id = ?').run(file, file && 'tmdb', id)
    if (row.coverFile && row.coverFile !== file) this.deleteCover(row.coverFile)
  }

  addCover(bytes: Uint8Array): string {
    const ext = imageExt(bytes)
    if (!ext) throw new AppError('File ini bukan gambar JPG, PNG, atau WebP.')
    const name = `${randomUUID()}.${ext}`
    writeFileSync(join(this.coverDir, name), bytes)
    return name
  }

  /** Menghapus file cover yang tidak dipakai, misalnya dari formulir yang dibatalkan. */
  cleanCovers(): void {
    const used = new Set(this.list().map((t) => t.coverFile))
    for (const name of readdirSync(this.coverDir))
      if (COVER_FILE.test(name) && !used.has(name)) this.deleteCover(name)
  }

  private requireCover(name: string): string {
    if (!COVER_FILE.test(name) || !existsSync(join(this.coverDir, name))) throw new AppError('File cover tidak ditemukan.')
    return name
  }

  private deleteCover(name: string): void {
    if (COVER_FILE.test(name)) rmSync(join(this.coverDir, name), { force: true })
  }
}

function imageExt(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp'
  return null
}
