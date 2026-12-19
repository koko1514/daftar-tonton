import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backup, backupDue, BACKUP_FOLDER, checkBackupDir, listBackups, readBackupConfig, writeBackupConfig } from '../src/main/backup'
import { copyData, readLocation, resolveDataDir, writeLocation } from '../src/main/location'
import { refreshTitles } from '../src/main/refresh'
import { Store } from '../src/main/store'
import { nextEpisode, progressText, totalText, watchedCount } from '../src/shared/progress'
import { formatTime, parseTime } from '../src/shared/time'
import { groupTitles, regionFromCountries, sortTitles } from '../src/shared/organize'
import type { Title } from '../src/shared/types'
import { Tmdb } from '../src/main/tmdb'
import { parseInput } from '../src/main/validate'
import type { TitleInput } from '../src/shared/types'

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5, 6, 7, 8])
const DAY = 86_400_000
const input = (change: Partial<TitleInput> = {}): TitleInput => ({
  title: 'Dune', year: 2021, mediaType: 'movie', status: 'planned', season: null, episode: null, stoppedAt: null, notes: '', region: null, pinned: false,
  cover: { kind: 'keep' }, tmdb: null, ...change
})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const image = () => new Response(PNG, { headers: { 'content-type': 'image/png' } })

let root: string
let store: Store
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'dt-'))
  store = new Store(join(root, 'a'))
})
afterEach(() => {
  try { store.close() } catch { /* sudah ditutup */ }
  rmSync(root, { recursive: true, force: true })
})

describe('validasi', () => {
  it('merapikan judul dan membuang progres pada film', () => {
    expect(parseInput(input({ title: '  Dune ', season: 2, episode: 3 }))).toMatchObject({ title: 'Dune', season: null, episode: null })
  })
  it('menolak judul kosong, status asing, dan nama file cover berbahaya', () => {
    expect(() => parseInput(input({ title: ' ' }))).toThrow('Judul belum diisi')
    expect(() => parseInput({ ...input(), status: 'x' })).toThrow()
    expect(() => parseInput({ ...input(), cover: { kind: 'file', name: '../../rahasia.png' } })).toThrow()
  })
})

describe('penyimpanan', () => {
  it('tetap ada setelah dibuka ulang', () => {
    store.create(input())
    store.close()
    store = new Store(join(root, 'a'))
    expect(store.list()).toMatchObject([{ title: 'Dune', status: 'planned' }])
  })
  it('menolak judul TMDB ganda, tetapi film dan serial dengan id sama boleh', () => {
    store.create(input({ tmdb: { id: 1, posterPath: null } }))
    expect(() => store.create(input({ tmdb: { id: 1, posterPath: null } }))).toThrow('sudah ada')
    store.create(input({ mediaType: 'tv', tmdb: { id: 1, posterPath: null } }))
    expect(store.list()).toHaveLength(2)
  })
  it('menghapus file cover lama saat diganti dan saat judul dihapus', () => {
    const t = store.create(input({ cover: { kind: 'file', name: store.addCover(PNG) } }))
    store.update(t.id, input({ cover: { kind: 'file', name: store.addCover(PNG) } }))
    expect(readdirSync(store.coverDir)).toHaveLength(1)
    store.remove(t.id)
    expect(readdirSync(store.coverDir)).toHaveLength(0)
  })
  it('menolak file yang bukan gambar dan membersihkan cover yatim', () => {
    expect(() => store.addCover(Uint8Array.from([1, 2, 3]))).toThrow('bukan gambar')
    store.addCover(PNG)
    store.cleanCovers()
    expect(readdirSync(store.coverDir)).toHaveLength(0)
  })
})

describe('TMDB', () => {
  it('hanya mengembalikan film dan serial', async () => {
    const fetcher = vi.fn(async () => json({ results: [
      { media_type: 'movie', id: 1, title: 'Dune', original_title: 'Dune', release_date: '2021-09-15', poster_path: '/a.jpg' },
      { media_type: 'tv', id: 2, name: 'Dark', original_name: 'Dark', first_air_date: '', poster_path: null },
      { media_type: 'person', id: 3, name: 'Orang' }
    ] }))
    expect(await new Tmdb(() => 'abc', fetcher).search('du')).toMatchObject([
      { tmdbId: 1, year: 2021, posterPath: '/a.jpg' }, { tmdbId: 2, mediaType: 'tv', title: 'Dark', year: null }
    ])
  })
  it('token panjang dikirim lewat header, bukan URL', async () => {
    const fetcher = vi.fn(async (_url: unknown, _init?: RequestInit) => json({}))
    await new Tmdb(() => 'eyJtoken', fetcher as typeof fetch).search('x')
    const [url, init] = fetcher.mock.calls[0]!
    expect(String(url)).not.toContain('eyJtoken')
    expect(init?.headers).toMatchObject({ authorization: 'Bearer eyJtoken' })
  })
  it('membedakan key kosong, key salah, dan offline tanpa membocorkan key', async () => {
    await expect(new Tmdb(() => null).search('x')).rejects.toMatchObject({ code: 'NO_KEY' })
    await expect(new Tmdb(() => 'k', async () => json({}, 401)).search('x')).rejects.toMatchObject({ code: 'BAD_KEY' })
    const offline = new Tmdb(() => 'rahasia', async (u) => { throw new Error(`gagal ${u}`) })
    await expect(offline.search('x')).rejects.toSatisfy((e: any) => e.code === 'OFFLINE' && !e.message.includes('rahasia'))
  })
  it('mencoba lagi setelah 429', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '0.01' } })).mockResolvedValue(json({ results: [] }))
    expect(await new Tmdb(() => 'k', fetcher).search('x')).toEqual([])
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
})

describe('pembaruan 6 bulan', () => {
  const online = () => new Tmdb(() => 'k', async (u) => (String(u).includes('/w500/') ? image() : json({ release_date: '2022-01-01', poster_path: '/baru.png' })))
  const offline = () => new Tmdb(() => 'k', async () => { throw new Error('offline') })
  const add = () => store.create(input({ title: 'Judul saya', notes: 'catatan', tmdb: { id: 1, posterPath: '/a.png' } }))

  it('mengunduh cover yang belum ada', async () => {
    add()
    expect(await refreshTitles(store, online())).toBe(true)
    // Judul lama diperbarui sekali dari TMDB untuk mengambil negara asal.
    expect(store.list()[0]).toMatchObject({ coverSource: 'tmdb', countries: [] })
    expect(await refreshTitles(store, online())).toBe(false)
  })
  it('memperbarui data berumur 150 hari tanpa mengubah isian pengguna', async () => {
    add()
    await refreshTitles(store, online(), Date.now() + 151 * DAY)
    expect(store.list()[0]).toMatchObject({ title: 'Judul saya', notes: 'catatan', year: 2022, posterPath: '/baru.png' })
    expect(readdirSync(store.coverDir)).toHaveLength(1)
  })
  it('saat offline: hari ke-160 dipertahankan, hari ke-181 dihapus, lalu pulih saat online', async () => {
    add()
    await refreshTitles(store, online())
    await refreshTitles(store, offline(), Date.now() + 160 * DAY)
    expect(store.list()[0]!.coverFile).not.toBeNull()
    await refreshTitles(store, offline(), Date.now() + 181 * DAY)
    expect(store.list()[0]).toMatchObject({ title: 'Judul saya', coverFile: null, posterPath: null, year: null })
    expect(readdirSync(store.coverDir)).toHaveLength(0)
    await refreshTitles(store, online())
    expect(store.list()[0]).toMatchObject({ year: 2022, coverSource: 'tmdb' })
  })
  it('tidak menimpa cover manual', async () => {
    const t = store.create(input({ tmdb: { id: 1, posterPath: '/a.png' }, cover: { kind: 'file', name: store.addCover(PNG) } }))
    await refreshTitles(store, online(), Date.now() + 200 * DAY)
    expect(store.list()[0]).toMatchObject({ coverSource: 'manual', coverFile: t.coverFile })
  })
})

describe('episode', () => {
  const one = [{ number: 0, episodes: 2 }, { number: 1, episodes: 12 }]
  const two = [...one, { number: 2, episodes: 8 }]
  it('berhenti di episode terakhir', () => {
    expect(nextEpisode({ seasons: one, season: null, episode: null })).toEqual({ season: 1, episode: 1 })
    expect(nextEpisode({ seasons: one, season: 1, episode: 11 })).toEqual({ season: 1, episode: 12 })
    expect(nextEpisode({ seasons: one, season: 1, episode: 12 })).toBeNull()
    expect(nextEpisode({ seasons: one, season: null, episode: 12 })).toBeNull()
  })
  it('lanjut ke season berikutnya lewat episode 0', () => {
    expect(nextEpisode({ seasons: two, season: 1, episode: 12 })).toEqual({ season: 2, episode: 0 })
    expect(nextEpisode({ seasons: two, season: 2, episode: 0 })).toEqual({ season: 2, episode: 1 })
    expect(watchedCount({ seasons: two, season: 2, episode: 0 })).toEqual({ watched: 12, total: 20 })
    expect(nextEpisode({ seasons: two, season: null, episode: 15 })).toEqual({ season: 2, episode: 4 })
    expect(nextEpisode({ seasons: two, season: 2, episode: 8 })).toBeNull()
  })
  it('tanpa data TMDB tidak dibatasi', () => {
    expect(nextEpisode({ seasons: null, season: 1, episode: 99 })).toEqual({ season: 1, episode: 100 })
    expect(nextEpisode({ seasons: [], season: null, episode: null })).toEqual({ season: null, episode: 1 })
  })
  it('menulis keterangan progres', () => {
    expect(totalText(one)).toBe('12 episode')
    expect(totalText(two)).toBe('2 season, 20 episode')
    expect(totalText(null)).toBe('')
    expect(progressText({ seasons: one, season: null, episode: null })).toBe('')
    expect(progressText({ seasons: one, season: 1, episode: 5 })).toBe('Episode 5 dari 12')
    expect(progressText({ seasons: two, season: 2, episode: 3 })).toBe('Season 2, Episode 3 dari 8')
    expect(progressText({ seasons: null, season: 1, episode: 5 })).toBe('Season 1, Episode 5')
  })
  it('menghitung kemajuan seluruh serial', () => {
    expect(watchedCount({ seasons: two, season: 2, episode: 3 })).toEqual({ watched: 15, total: 20 })
    expect(watchedCount({ seasons: two, season: null, episode: null })).toEqual({ watched: 0, total: 20 })
    expect(watchedCount({ seasons: one, season: 1, episode: 99 })).toEqual({ watched: 12, total: 12 })
    expect(watchedCount({ seasons: two, season: 0, episode: 1 })).toBeNull()
    expect(watchedCount({ seasons: null, season: 1, episode: 1 })).toBeNull()
  })
  it('serial berjalan diperbarui tiap hari, serial tamat tidak', async () => {
    let status = 'Returning Series'
    let episodes = 10
    const fetcher = vi.fn(async (u: unknown) => String(u).includes('/w500/') ? image()
      : json({ first_air_date: '2025-12-06', poster_path: '/a.png', status, seasons: [{ season_number: 1, episode_count: episodes }] }))
    const tmdb = new Tmdb(() => 'k', fetcher as typeof fetch)
    store.create(input({ mediaType: 'tv', tmdb: { id: 9, posterPath: '/a.png' } }))
    await refreshTitles(store, tmdb)
    expect(store.list()[0]).toMatchObject({ seasons: [{ number: 1, episodes: 10 }], ended: false, coverSource: 'tmdb' })
    expect(await refreshTitles(store, tmdb)).toBe(false)
    ;[status, episodes] = ['Ended', 12]
    await refreshTitles(store, tmdb, Date.now() + 2 * DAY)
    expect(store.list()[0]).toMatchObject({ seasons: [{ number: 1, episodes: 12 }], ended: true })
    const calls = fetcher.mock.calls.length
    await refreshTitles(store, tmdb, Date.now() + 30 * DAY)
    expect(fetcher).toHaveBeenCalledTimes(calls)
  })
  it('database versi 1.1.0 ditingkatkan tanpa kehilangan data', () => {
    const t = store.create(input({ mediaType: 'tv', season: 1, episode: 3, notes: 'lama' }))
    store.close()
    const old = new DatabaseSync(join(root, 'a', 'daftar-tonton.db'))
    old.exec('ALTER TABLE titles DROP COLUMN seasons; ALTER TABLE titles DROP COLUMN stopped_at; ALTER TABLE titles DROP COLUMN region; ALTER TABLE titles DROP COLUMN pinned; ALTER TABLE titles DROP COLUMN countries; ALTER TABLE titles DROP COLUMN ended')
    old.close()
    store = new Store(join(root, 'a'))
    expect(store.list()).toMatchObject([{ id: t.id, season: 1, episode: 3, notes: 'lama', stoppedAt: null, region: null, pinned: false, countries: null, seasons: null, ended: null }])
  })
})

describe('penanda menit', () => {
  it('membaca dan menulis waktu', () => {
    expect(['15:20', '15.20', '15', '75:00', '1:05:20', ' 0:45 '].map(parseTime)).toEqual([920, 920, 900, 4500, 3920, 45])
    expect(['', 'abc', '15:75', '1:70:00', '0:00', '1:2:3:4', '-5', '99:00:00'].map(parseTime)).toEqual(Array(8).fill(null))
    expect([920, 3920, 45].map(formatTime)).toEqual(['15:20', '1:05:20', '0:45'])
  })
  it('terhapus saat pindah episode atau selesai, dan tetap ada saat hal lain diubah', () => {
    const tv = (change: Partial<TitleInput>) => parseInput(input({ mediaType: 'tv', status: 'watching', season: 1, episode: 4, stoppedAt: 920, ...change }))
    const { id } = store.create(tv({}))
    expect(store.update(id, tv({ notes: 'x' })).stoppedAt).toBe(920)
    expect(store.update(id, tv({ episode: 5 })).stoppedAt).toBeNull()
    expect(store.update(id, tv({ episode: 5, stoppedAt: 60 })).stoppedAt).toBe(60)
    expect(store.update(id, tv({ episode: 5, stoppedAt: 60, status: 'completed' })).stoppedAt).toBeNull()
  })
})

describe('urutan, kelompok, dan bintang', () => {
  const t = (title: string, change: Partial<Title> = {}): Title => ({
    id: title, title, year: null, mediaType: 'movie', status: 'planned', season: null, episode: null, stoppedAt: null,
    notes: '', region: null, pinned: false, tmdbId: null, posterPath: null, coverFile: null, coverSource: null,
    tmdbFetchedAt: null, seasons: null, ended: null, countries: null, createdAt: '2026-01-01', updatedAt: '2026-01-01', ...change
  })
  const list = [t('Zeta', { year: 2010, updatedAt: '2026-03' }), t('alfa', { year: 2024, createdAt: '2026-05' }),
    t('Beta', { updatedAt: '2026-04' }), t('Episode 10'), t('Episode 9')]
  const names = (l: Title[]) => l.map((x) => x.title)
  it('mengurutkan, dengan judul tanpa tahun di akhir', () => {
    expect(names(sortTitles(list, 'title'))).toEqual(['alfa', 'Beta', 'Episode 9', 'Episode 10', 'Zeta'])
    expect(names(sortTitles(list, 'newest')).slice(0, 3)).toEqual(['alfa', 'Zeta', 'Beta'])
    expect(names(sortTitles(list, 'oldest')).slice(0, 3)).toEqual(['Zeta', 'alfa', 'Beta'])
    expect(names(sortTitles(list, 'updated')).slice(0, 2)).toEqual(['Beta', 'Zeta'])
    expect(names(sortTitles(list, 'added'))[0]).toBe('alfa')
  })
  it('judul berbintang selalu paling atas', () => {
    const pinned = [...list, t('Yota', { pinned: true })]
    expect(names(sortTitles(pinned, 'title'))[0]).toBe('Yota')
    expect(names(sortTitles(pinned, 'newest'))[0]).toBe('Yota')
  })
  it('menentukan asal dari negara TMDB, dengan pilihan sendiri didahulukan', () => {
    expect(['KR', 'TW', 'JP', 'US', 'GB', 'IN'].map((c) => regionFromCountries([c])))
      .toEqual(['korea', 'china', 'japan', 'west', 'west', 'other'])
    expect(regionFromCountries([])).toBeNull()
    expect(regionFromCountries(['IN', 'KR'])).toBe('korea')
    const sections = groupTitles([t('A', { countries: ['KR'] }), t('B', { countries: ['US'], region: 'korea' }), t('C'), t('D', { countries: ['US'] })], 'region')
    expect(sections.map((s) => [s.label, names(s.titles)])).toEqual([['Korea', ['A', 'B']], ['Barat', ['D']], ['Asal belum diketahui', ['C']]])
    expect(groupTitles([t('A'), t('B', { mediaType: 'tv' })], 'type').map((s) => s.label)).toEqual(['Film', 'Series'])
  })
  it('bintang hanya berlaku di Watchlist', () => {
    const { id } = store.create(parseInput(input({ pinned: true, region: 'korea' })))
    expect(store.get(id)).toMatchObject({ pinned: true, region: 'korea' })
    expect(store.update(id, parseInput(input({ pinned: true, status: 'watching' }))).pinned).toBe(false)
    expect(() => parseInput({ ...input(), region: 'mars' })).toThrow('Asal')
  })
  it('mengambil negara asal untuk judul lama', async () => {
    const fetcher = vi.fn(async (u: unknown) => String(u).includes('/w500/') ? image()
      : json({ release_date: '2020-01-01', poster_path: '/a.png', origin_country: [], production_countries: [{ iso_3166_1: 'KR' }] }))
    const { id } = store.create(input({ tmdb: { id: 5, posterPath: '/a.png' } }))
    await refreshTitles(store, new Tmdb(() => 'k', fetcher as typeof fetch))
    expect(store.get(id).countries).toEqual(['KR'])
  })
})

describe('cadangan', () => {
  let to: string
  beforeEach(() => { to = join(root, 'cadangan'); mkdirSync(to) })
  const day = (n: number) => new Date(2026, 0, n, 9)

  it('menyalin daftar dan cover lengkap, dan bisa langsung dibuka sebagai data', async () => {
    const { id } = store.create(input({ cover: { kind: 'file', name: store.addCover(PNG) }, notes: 'asli' }))
    store.addCover(PNG) // tidak dipakai, jadi tidak ikut
    const name = await backup(store, to, day(5))
    expect(name).toBe('2026-01-05')
    store.update(id, input({ notes: 'berubah' }))
    store.remove(id)
    store.close()
    store = new Store(resolveDataDir(join(to, BACKUP_FOLDER, name)))
    expect(store.list()).toHaveLength(1)
    expect(store.get(id).notes).toBe('asli')
    expect(readdirSync(store.coverDir)).toEqual([store.get(id).coverFile])
  })
  it('dibuat tiap 7 hari dan menyimpan 4 terbaru tanpa menyentuh file lain', async () => {
    store.create(input())
    expect(backupDue({ dir: to, last: null }, day(1))).toBe(true)
    await backup(store, to, day(1))
    expect(backupDue({ dir: to, last: null }, day(7))).toBe(false)
    expect(backupDue({ dir: to, last: null }, day(8))).toBe(true)
    mkdirSync(join(to, BACKUP_FOLDER, 'foto liburan'))
    writeFileSync(join(to, BACKUP_FOLDER, '2020-01-01'), 'bukan cadangan')
    for (const n of [8, 15, 22, 29, 29]) await backup(store, to, day(n))
    expect(listBackups(to)).toEqual(['2026-01-08', '2026-01-15', '2026-01-22', '2026-01-29'])
    expect(readdirSync(join(to, BACKUP_FOLDER))).toEqual(expect.arrayContaining(['foto liburan', '2020-01-01', 'CARA MEMULIHKAN.txt']))
    expect(readdirSync(join(to, BACKUP_FOLDER))).not.toContain('sedang-dibuat')
  })
  it('cadangan lama tetap utuh bila yang baru gagal', async () => {
    store.create(input())
    await backup(store, to, day(1))
    store.close()
    await expect(backup(store, to, day(1))).rejects.toThrow('gagal dibuat')
    expect(listBackups(to)).toEqual(['2026-01-01'])
    await expect(backup(store, join(root, 'hilang'), day(1))).rejects.toThrow('tidak ditemukan')
    expect(existsSync(join(root, 'hilang'))).toBe(false)
  })
  it('menolak folder di dalam folder data, dan mengingat pilihan', () => {
    expect(() => checkBackupDir(store.dir, store.dir)).toThrow('di luar')
    expect(() => checkBackupDir(store.coverDir, store.dir)).toThrow('di luar')
    expect(() => checkBackupDir(to, store.dir)).not.toThrow()
    expect(() => checkBackupDir('Z:\\aman', store.dir)).not.toThrow()
    const file = join(root, 'backup.json')
    writeBackupConfig(file, { dir: to, last: '2026-01-01' })
    expect(readBackupConfig(file)).toEqual({ dir: to, last: '2026-01-01' })
    writeBackupConfig(file, null)
    expect(readBackupConfig(file)).toBeNull()
  })
  it('tidak mengingatkan soal flashdisk yang dilepas sebelum jadwalnya', () => {
    const gone = { dir: join(root, 'dilepas'), last: '2026-01-01' }
    expect(backupDue(gone, day(5))).toBe(false)
    expect(backupDue(gone, day(8))).toBe(true)
  })
})

describe('lokasi data', () => {
  it('menyalin data ke folder baru dan menolak folder yang sudah berisi', () => {
    store.create(input({ cover: { kind: 'file', name: store.addCover(PNG) } }))
    store.close()
    const to = resolveDataDir(join(root, 'b'))
    copyData(join(root, 'a'), to)
    store = new Store(to)
    expect(existsSync(join(store.coverDir, store.list()[0]!.coverFile!))).toBe(true)
    expect(resolveDataDir(to)).toBe(to)
    expect(() => copyData(join(root, 'a'), to)).toThrow('sudah berisi')
  })
  it('mengingat lokasi', () => {
    const file = join(root, 'location.json')
    expect(readLocation(file)).toBeNull()
    writeLocation(file, 'D:\\Film')
    expect(readLocation(file)).toBe('D:\\Film')
  })
})
