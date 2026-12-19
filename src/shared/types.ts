import type { Region } from './organize'

export type Status = 'watching' | 'planned' | 'completed'
export type MediaType = 'movie' | 'tv'

export interface Season {
  number: number
  episodes: number
}

export interface Title {
  id: string
  title: string
  year: number | null
  mediaType: MediaType
  status: Status
  season: number | null
  episode: number | null
  /** Posisi berhenti di tengah tontonan, dalam detik. */
  stoppedAt: number | null
  notes: string
  /** Kelompok asal yang dipilih sendiri; null berarti mengikuti TMDB. */
  region: Region | null
  /** Berbintang di Watchlist, sehingga tampil paling atas. */
  pinned: boolean
  tmdbId: number | null
  posterPath: string | null
  coverFile: string | null
  coverSource: 'tmdb' | 'manual' | null
  tmdbFetchedAt: string | null
  /** Jumlah episode per season dari TMDB; null bila belum diambil. */
  seasons: Season[] | null
  /** Kode negara asal dari TMDB, misalnya KR; null bila belum diambil. */
  countries: string[] | null
  /** Apakah serial sudah tamat tayang. */
  ended: boolean | null
  createdAt: string
  updatedAt: string
}

/** Perubahan cover yang diminta formulir. */
export type CoverChange = { kind: 'keep' } | { kind: 'none' } | { kind: 'file'; name: string }

export interface TitleInput {
  title: string
  year: number | null
  mediaType: MediaType
  status: Status
  season: number | null
  episode: number | null
  /** Posisi berhenti di tengah tontonan, dalam detik. */
  stoppedAt: number | null
  notes: string
  /** Kelompok asal yang dipilih sendiri; null berarti mengikuti TMDB. */
  region: Region | null
  /** Berbintang di Watchlist, sehingga tampil paling atas. */
  pinned: boolean
  cover: CoverChange
  /** Diisi bila judul dipilih dari hasil TMDB. */
  tmdb: { id: number; posterPath: string | null } | null
}

export interface SearchResult {
  tmdbId: number
  mediaType: MediaType
  title: string
  originalTitle: string
  year: number | null
  posterPath: string | null
}

export interface BackupStatus {
  /** Null berarti cadangan otomatis belum diaktifkan. */
  dir: string | null
  /** Tanggal cadangan terakhir, misalnya 2026-12-19. */
  last: string | null
  sameDrive: boolean
  error: string | null
}

export interface Settings {
  hasKey: boolean
  dataDir: string
  version: string
  backup: BackupStatus
}

export type ErrorCode = 'NO_KEY' | 'BAD_KEY' | 'OFFLINE' | 'OTHER'
export type Result<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string }

export interface Api {
  list(): Promise<Result<Title[]>>
  create(input: TitleInput): Promise<Result<Title>>
  update(id: string, input: TitleInput): Promise<Result<Title>>
  remove(id: string): Promise<Result<null>>
  search(query: string): Promise<Result<SearchResult[]>>
  pickCover(): Promise<Result<string | null>>
  getSettings(): Promise<Result<Settings>>
  saveKey(key: string): Promise<Result<null>>
  clearKey(): Promise<Result<null>>
  openDataDir(): Promise<Result<null>>
  moveDataDir(): Promise<Result<string | null>>
  openTmdb(): Promise<Result<null>>
  pickBackupDir(): Promise<Result<string | null>>
  backupNow(): Promise<Result<null>>
  stopBackup(): Promise<Result<null>>
  onChanged(callback: () => void): () => void
}
