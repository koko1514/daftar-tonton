import type { CoverChange, TitleInput } from '../shared/types'
import { isRegion } from '../shared/organize'
import { AppError } from './errors'

export const COVER_FILE = /^[0-9a-f-]{36}\.(jpg|png|webp)$/
export const POSTER_PATH = /^\/[\w-]+\.(jpg|png|webp)$/

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

function optionalInt(value: unknown, min: number, max: number, label: string): number | null {
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max)
    throw new AppError(`${label} harus berupa angka ${min} sampai ${max}.`)
  return value
}

function parseCover(value: unknown): CoverChange {
  if (isObject(value)) {
    if (value.kind === 'keep' || value.kind === 'none') return { kind: value.kind }
    if (value.kind === 'file' && typeof value.name === 'string' && COVER_FILE.test(value.name))
      return { kind: 'file', name: value.name }
  }
  throw new AppError('Cover tidak valid.')
}

export function parseInput(value: unknown): TitleInput {
  if (!isObject(value)) throw new AppError('Data judul tidak valid.')
  const title = typeof value.title === 'string' ? value.title.trim() : ''
  if (!title) throw new AppError('Judul belum diisi.')
  if (title.length > 300) throw new AppError('Judul terlalu panjang.')
  if (value.mediaType !== 'movie' && value.mediaType !== 'tv') throw new AppError('Jenis tidak valid.')
  if (value.status !== 'watching' && value.status !== 'planned' && value.status !== 'completed')
    throw new AppError('Status tidak valid.')

  let tmdb: TitleInput['tmdb'] = null
  if (isObject(value.tmdb)) {
    const { id, posterPath } = value.tmdb
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 1) throw new AppError('Data TMDB tidak valid.')
    tmdb = { id, posterPath: typeof posterPath === 'string' && POSTER_PATH.test(posterPath) ? posterPath : null }
  }
  const isTv = value.mediaType === 'tv'
  return {
    title,
    year: optionalInt(value.year, 1870, 2200, 'Tahun'),
    mediaType: value.mediaType,
    status: value.status,
    season: isTv ? optionalInt(value.season, 0, 999, 'Season') : null,
    episode: isTv ? optionalInt(value.episode, 0, 99999, 'Episode') : null,
    stoppedAt: value.status === 'completed' ? null : optionalInt(value.stoppedAt, 1, 86400, 'Menit'),
    notes: typeof value.notes === 'string' ? value.notes.trim().slice(0, 5000) : '',
    region: value.region === null || value.region === undefined ? null
      : isRegion(value.region) ? value.region : (() => { throw new AppError('Asal tidak valid.') })(),
    pinned: value.status === 'planned' && value.pinned === true,
    cover: parseCover(value.cover),
    tmdb
  }
}
