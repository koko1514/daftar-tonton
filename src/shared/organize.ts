import type { Title } from './types'

export const REGIONS = {
  korea: 'Korea',
  china: 'China',
  japan: 'Jepang',
  thailand: 'Thailand',
  indonesia: 'Indonesia',
  west: 'Barat',
  other: 'Lainnya'
} as const
export type Region = keyof typeof REGIONS
export const isRegion = (v: unknown): v is Region => typeof v === 'string' && Object.hasOwn(REGIONS, v)

const BY_COUNTRY: Record<string, Region> = {
  KR: 'korea', CN: 'china', TW: 'china', HK: 'china', JP: 'japan', TH: 'thailand', ID: 'indonesia'
}
// Amerika Utara, Eropa Barat dan Utara, Australia, dan Selandia Baru.
for (const code of 'US CA GB IE AU NZ FR DE ES IT PT NL BE LU CH AT DK SE NO FI IS'.split(' ')) BY_COUNTRY[code] = 'west'

/** Kelompok asal dari kode negara TMDB; null bila belum diketahui. */
export function regionFromCountries(countries: string[] | null): Region | null {
  if (!countries?.length) return null
  for (const c of countries) if (BY_COUNTRY[c]) return BY_COUNTRY[c]
  return 'other'
}

export const regionOf = (t: Pick<Title, 'region' | 'countries'>): Region | null => t.region ?? regionFromCountries(t.countries)

export const SORTS = {
  updated: 'Terakhir diubah',
  added: 'Baru ditambahkan',
  title: 'Judul A–Z',
  newest: 'Tahun rilis terbaru',
  oldest: 'Tahun rilis terlama'
} as const
export type Sort = keyof typeof SORTS

export const GROUPS = { none: 'Tanpa kelompok', region: 'Asal negara', type: 'Film dan series' } as const
export type Group = keyof typeof GROUPS

const byTitle = (a: Title, b: Title) => a.title.localeCompare(b.title, 'id', { sensitivity: 'base', numeric: true })
const byYear = (dir: 1 | -1) => (a: Title, b: Title) =>
  // Judul tanpa tahun selalu di akhir.
  a.year === b.year ? byTitle(a, b) : a.year === null ? 1 : b.year === null ? -1 : (a.year - b.year) * dir
const COMPARE: Record<Sort, (a: Title, b: Title) => number> = {
  updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  added: (a, b) => b.createdAt.localeCompare(a.createdAt),
  title: byTitle,
  newest: byYear(-1),
  oldest: byYear(1)
}

/** Judul berbintang selalu di atas, lalu sesuai urutan yang dipilih. */
export function sortTitles(titles: Title[], sort: Sort): Title[] {
  return [...titles].sort((a, b) => Number(b.pinned) - Number(a.pinned) || COMPARE[sort](a, b))
}

export interface Section { key: string; label: string; titles: Title[] }

export function groupTitles(titles: Title[], group: Group): Section[] {
  if (group === 'none') return [{ key: 'all', label: '', titles }]
  const order: [string, string][] = group === 'type'
    ? [['movie', 'Film'], ['tv', 'Series']]
    : [...Object.entries(REGIONS), ['unknown', 'Asal belum diketahui']]
  const keyOf = (t: Title) => (group === 'type' ? t.mediaType : regionOf(t) ?? 'unknown')
  return order
    .map(([key, label]) => ({ key, label, titles: titles.filter((t) => keyOf(t) === key) }))
    .filter((s) => s.titles.length)
}
