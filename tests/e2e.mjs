// Menjalankan aplikasi hasil build dengan server TMDB tiruan. Pakai: node tests/e2e.mjs <folder-hasil>
import { _electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'
import electronPath from 'electron'

const shots = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'dt-shots-'))
mkdirSync(shots, { recursive: true })

function png([r, g, b]) {
  const [w, h] = [200, 300]
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    raw.set([r, g, b].map((c) => Math.round(c * (1 - (y / h) * 0.6))), y * (w * 3 + 1) + 1 + x * 3)
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(body.length + 8)
    out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4)
    return out
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2], 8)
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const posters = { '/a.png': [210, 120, 50], '/b.png': [60, 90, 180], '/c.png': [150, 40, 60] }
const results = [
  { media_type: 'movie', id: 1, title: 'Film Contoh', original_title: 'Film Contoh', release_date: '2021-09-15', poster_path: '/a.png' },
  { media_type: 'tv', id: 2, name: 'Serial Contoh', original_name: 'Example Series', first_air_date: '2017-12-01', poster_path: '/b.png' },
  { media_type: 'movie', id: 3, title: 'Film Contoh', original_title: 'Film Contoh', release_date: '1984-12-14', poster_path: '/c.png' },
  { media_type: 'person', id: 4, name: 'Orang Contoh' }
]
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const poster = posters[url.pathname.replace(/^\/t\/p\/w\d+/, '')]
  if (poster) return res.setHeader('content-type', 'image/png').end(png(poster))
  if (url.pathname === '/3/tv/2') return res.setHeader('content-type', 'application/json').end(JSON.stringify({
    first_air_date: '2017-12-01', poster_path: '/b.png', status: 'Ended',
    origin_country: ['KR'], seasons: [{ season_number: 0, episode_count: 3 }, { season_number: 1, episode_count: 5 }, { season_number: 2, episode_count: 2 }]
  }))
  if (url.pathname === '/3/movie/1') return res.setHeader('content-type', 'application/json').end(JSON.stringify({
    release_date: '2021-09-15', poster_path: '/a.png', origin_country: ['US']
  }))
  if (url.searchParams.get('api_key') !== 'kunci-uji') return res.writeHead(401).end('{}')
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify(url.pathname === '/3/search/multi' ? { results: url.searchParams.get('query') === 'kosong' ? [] : results } : {}))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))

const dir = mkdtempSync(join(tmpdir(), 'dt-e2e-'))
const env = { ...process.env, DT_TEST_DIR: dir, DT_TEST_TMDB: `http://127.0.0.1:${server.address().port}` }
delete env.ELECTRON_RUN_AS_NODE
const launch = async () => {
  const app = await _electron.launch({ executablePath: electronPath, args: ['.'], env })
  const page = await app.firstWindow()
  page.setDefaultTimeout(8000)
  page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text()))
  page.on('pageerror', (e) => { throw e })
  return { app, page }
}
const button = (page, name, exact = true) => page.getByRole('button', { name, exact })
const loaded = (page, selector, n) => page.waitForFunction(([s, n]) => {
  const all = [...document.querySelectorAll(s)]
  return all.length === n && all.every((i) => i.complete && i.naturalWidth > 0)
}, [selector, n])

let { app, page } = await launch()
try {
  await page.getByText('Belum ada yang sedang ditonton').waitFor()
  await page.screenshot({ path: join(shots, '1-kosong.png') })

  // Tanpa key: diarahkan ke Pengaturan. Key salah ditolak, key benar disimpan terenkripsi.
  await button(page, 'Tambah judul').click()
  await page.getByLabel('Judul film atau series').fill('contoh')
  await button(page, 'Buka Pengaturan').click()
  await page.getByLabel('API key TMDB').fill('salah')
  await button(page, 'Simpan key').click()
  await page.getByText('API key TMDB ditolak').waitFor()
  await page.getByLabel('API key TMDB').fill('kunci-uji')
  await button(page, 'Simpan key').click()
  await page.getByText('API key berfungsi').waitFor()
  await loaded(page, '.tmdb-logo', 1)
  await page.screenshot({ path: join(shots, '2-pengaturan.png') })
  assert(!readFileSync(join(dir, 'tmdb-key.bin')).includes('kunci-uji'), 'key harus terenkripsi')
  await button(page, 'Tutup').click()

  // Serial dari hasil pencarian.
  await button(page, 'Tambah judul').click()
  await page.getByLabel('Judul film atau series').fill('contoh')
  await loaded(page, '.results img', 3)
  await page.screenshot({ path: join(shots, '3-cari.png') })
  await button(page, /Serial Contoh/, false).click()
  await page.getByLabel('Season terakhir').fill('1')
  await page.getByLabel('Episode terakhir').fill('4')
  await page.screenshot({ path: join(shots, '4-formulir.png') })
  await button(page, 'Tambahkan').click()
  await loaded(page, '.card img', 1)
  const plus = () => button(page, 'Tambah satu episode Serial Contoh').click()
  await page.getByText('Season 1, Episode 4 dari 5').waitFor()
  // Penanda menit: salah ketik ditolak, lalu tersimpan, dan hilang setelah episode selesai.
  await button(page, 'Tandai menit Serial Contoh').click()
  await page.keyboard.type('15:99')
  await page.keyboard.press('Enter')
  await page.getByText('Tulis seperti 15:20').waitFor()
  await page.screenshot({ path: join(shots, '4c-menit-salah.png') })
  await page.getByPlaceholder('15:20').fill('15:20')
  await page.keyboard.press('Enter')
  await page.getByText('Episode 5 berhenti di 15:20').waitFor()
  await button(page, 'Ubah Serial Contoh').click()
  await page.getByLabel('Catatan').fill('Rekomendasi teman.\nTonton dengan subtitle.')
  await button(page, 'Simpan perubahan').click()
  await button(page, 'Ubah Serial Contoh').hover()
  await page.getByText('Episode 5 berhenti di 15:20').waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(shots, '4d-menit.png') })
  await plus()
  await page.getByText('Season 1, Episode 5 dari 5').waitFor()
  await page.getByText('2 season, 7 episode').waitFor()
  assert.equal(await button(page, 'Tambah satu episode Serial Contoh').count(), 0)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(shots, '4b-lanjut.png') })
  await button(page, 'Lanjut season 2 Serial Contoh').click()
  await page.getByText('Season 2, Episode 0 dari 2').waitFor()
  await plus()
  await page.getByText('Season 2, Episode 1 dari 2').waitFor()

  // Film, lalu judul yang sama ditolak.
  for (const again of [false, true]) {
    await button(page, 'Tambah judul').click()
    await page.getByLabel('Judul film atau series').fill('contoh')
    await button(page, /Film Contoh.*2021/, false).click()
    await button(page, 'Tambahkan').click()
    if (again) { await page.getByText('sudah ada di daftar').waitFor(); await button(page, 'Tutup').click() }
    else await loaded(page, '.card img', 2)
  }

  // Tanpa pencarian.
  await button(page, 'Tambah judul').click()
  await page.getByLabel('Judul film atau series').fill('kosong')
  await page.getByText('Tidak ada hasil').waitFor()
  await button(page, /secara manual/, false).click()
  await page.getByLabel('Judul', { exact: true }).fill('Film pendek buatan teman')
  await page.getByRole('radio', { name: 'Watchlist' }).check()
  await button(page, 'Tambahkan').click()
  await page.locator('.cover-blank').waitFor()
  await button(page, 'Mulai nonton').click()
  await page.getByText('Watchlist masih kosong').waitFor()
  await page.locator('nav button').first().click()
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 3)
  await loaded(page, '.card img', 2)
  await page.screenshot({ path: join(shots, '5-daftar.png') })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: join(shots, '6-gelap.png') })

  // Tombol kartu tidak boleh terpotong, juga di jendela sempit.
  for (const width of [560, 1180]) {
    await app.evaluate(({ BrowserWindow }, w) => BrowserWindow.getAllWindows()[0].setSize(w, 780), width)
    await page.waitForTimeout(400)
    if (width === 560) await page.screenshot({ path: join(shots, '7-sempit.png') })
    assert.deepEqual(await page.$$eval('.card-actions button', (all) => all.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent)), [], `terpotong pada ${width}px`)
  }

  // Episode terakhir: tombol Episode hilang, tersisa Selesai.
  await plus()
  await page.getByText('Season 2, Episode 2 dari 2').waitFor()
  assert.equal(await button(page, 'Tambah satu episode Serial Contoh').count(), 0)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(shots, '9-tamat.png') })
  await button(page, 'Ubah Serial Contoh').click()
  await page.screenshot({ path: join(shots, '10-ubah-serial.png') })
  await button(page, 'Tutup').click()

  // Penanda menit pada film bisa dihapus.
  await button(page, 'Tandai menit Film Contoh').click()
  await page.keyboard.type('1:05:20')
  await page.keyboard.press('Enter')
  await page.getByText('Berhenti di 1:05:20').waitFor()
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(shots, '9b-film.png') })
  await button(page, /Ubah menit Film Contoh/, false).click()
  await button(page, 'Hapus penanda menit').click()
  await button(page, 'Tandai menit Film Contoh').waitFor()

  // Hapus butuh konfirmasi.
  await button(page, 'Ubah Film pendek buatan teman').click()
  await page.screenshot({ path: join(shots, '8-ubah.png') })
  await button(page, 'Hapus').click()
  await button(page, 'Ya, hapus permanen').click()
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 2)

  // Dibuka ulang tanpa server: data dan cover masih ada.
  await app.close()
  server.closeAllConnections(); server.close()
  ;({ app, page } = await launch())
  await loaded(page, '.card img', 2)
  await page.getByText('Season 2, Episode 2 dari 2').waitFor()
  assert.equal(readdirSync(join(dir, 'data', 'covers')).length, 2)
  await button(page, 'Tambah judul').click()
  await page.getByLabel('Judul film atau series').fill('contoh')
  await page.getByText('Tidak bisa terhubung ke TMDB').waitFor()
  await button(page, 'Tutup').click()
  await page.locator('.card', { hasText: 'Serial Contoh' }).getByRole('button', { name: 'Selesai' }).click()
  await page.waitForFunction(() => document.querySelectorAll('.card').length === 1)
  await page.locator('nav button').last().click()
  await page.getByText('Serial Contoh').waitFor()

  // Watchlist: urutan, bintang, dan kelompok (masih offline, jadi ditambah manual).
  await page.locator('nav button').nth(1).click()
  for (const [name, region] of [['Zeta manual', ''], ['Alfa manual', 'Korea'], ['Mega manual', '']]) {
    await button(page, 'Tambah judul').click()
    await page.getByLabel('Judul film atau series').fill(name)
    await button(page, /secara manual/, false).click()
    if (region) await page.getByLabel('Asal').selectOption({ label: region })
    await button(page, 'Tambahkan').click()
    await page.locator('.card', { hasText: name }).waitFor()
  }
  const titles = () => page.$$eval('.card h3', (all) => all.map((h) => h.textContent))
  await page.getByLabel('Urutkan').selectOption('title')
  assert.deepEqual(await titles(), ['Alfa manual', 'Mega manual', 'Zeta manual'])
  await page.locator('.card', { hasText: 'Zeta manual' }).hover()
  await button(page, 'Prioritas Zeta manual').click()
  await page.waitForFunction(() => document.querySelector('.card h3')?.textContent === 'Zeta manual')
  assert.deepEqual(await titles(), ['Zeta manual', 'Alfa manual', 'Mega manual'])
  await page.getByLabel('Kelompokkan').selectOption('region')
  await page.getByRole('heading', { name: /Korea/ }).waitFor()
  assert.deepEqual(await page.$$eval('.section > h2', (all) => all.map((h) => h.firstChild.textContent.trim())), ['Korea', 'Asal belum diketahui'])
  await page.mouse.move(0, 0)
  await page.waitForTimeout(300)
  await page.screenshot({ path: join(shots, '11-watchlist.png') })
  // Tombol kelompok: hanya kelompok yang dipilih yang tampil.
  await button(page, 'Asal belum diketahui 2').click()
  assert.deepEqual(await titles(), ['Zeta manual', 'Mega manual'])
  await page.screenshot({ path: join(shots, '12-pilih-kelompok.png') })
  // Pencarian yang tidak ada di kelompok itu kembali menampilkan semua.
  await page.getByLabel('Cari di daftar ini').fill('Alfa')
  assert.deepEqual(await titles(), ['Alfa manual'])
  await page.getByLabel('Cari di daftar ini').fill('')
  await page.locator('nav button').last().click()
  await page.locator('.card', { hasText: 'Serial Contoh' }).getByText('Series · 2017 · Korea').waitFor()

  // Pilihan urutan dan kelompok diingat setelah dibuka ulang.
  await app.close()
  ;({ app, page } = await launch())
  await page.locator('nav button').nth(1).click()
  assert.equal(await page.getByLabel('Urutkan').inputValue(), 'title')
  assert.equal(await page.getByLabel('Kelompokkan').inputValue(), 'region')
  assert.deepEqual(await titles(), ['Zeta manual', 'Mega manual'])
  await button(page, 'Semua 3').click()
  assert.equal((await titles())[0], 'Alfa manual')

  // Status awal di formulir mengikuti tab yang sedang dibuka.
  for (const [i, name] of ['Sedang ditonton', 'Watchlist', 'Selesai'].entries()) {
    await page.locator('nav button').nth(i).click()
    await button(page, 'Tambah judul').click()
    await page.getByLabel('Judul film atau series').fill('Uji status')
    await button(page, /secara manual/, false).click()
    assert.equal(await page.getByRole('radio', { name }).isChecked(), true, name)
    if (name === 'Selesai') await button(page, 'Tambahkan').click()
    else await page.keyboard.press('Escape')
    await page.locator('dialog[open]').waitFor({ state: 'detached' })
  }
  await page.locator('nav button[aria-current=page]', { hasText: 'Selesai' }).waitFor()
  await page.locator('.card', { hasText: 'Uji status' }).waitFor()

  // Cadangan otomatis: pilih folder, dibuat sendiri saat dibuka, dan memberi tahu bila foldernya hilang.
  const target = mkdtempSync(join(tmpdir(), 'dt-cadangan-'))
  const backups = join(target, 'Daftar Tonton Cadangan')
  await app.evaluate(({ dialog }, dir) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [dir] }) }, target)
  await button(page, 'Pengaturan').click()
  await page.screenshot({ path: join(shots, '13-cadangan-mati.png') })
  await button(page, 'Pilih folder cadangan…').click()
  await page.getByText('cadangan pertama sudah dibuat').waitFor()
  await page.getByText('Cadangan terakhir:').waitFor()
  const [today] = readdirSync(backups).filter((n) => /^\d{4}-/.test(n))
  assert(existsSync(join(backups, today, 'daftar-tonton.db')))
  await button(page, 'Matikan').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(shots, '14-cadangan-aktif.png') })
  await button(page, 'Cadangkan sekarang').click()
  await page.getByText('Cadangan sudah dibuat.').waitFor()
  await app.close()
  renameSync(join(backups, today), join(backups, '2020-01-01'))
  ;({ app, page } = await launch())
  for (let i = 0; i < 50 && !existsSync(join(backups, today)); i++) await page.waitForTimeout(100)
  assert.deepEqual(readdirSync(backups).filter((n) => /^\d{4}-/.test(n)), ['2020-01-01', today])
  await app.close()
  renameSync(target, `${target}-lepas`)
  // Baru saja dicadangkan: folder yang dilepas belum perlu diingatkan.
  ;({ app, page } = await launch())
  await page.locator('.card').first().waitFor()
  await page.waitForTimeout(500)
  assert.equal(await page.getByText('Folder cadangan tidak ditemukan').count(), 0)
  await app.close()
  writeFileSync(join(dir, 'backup.json'), JSON.stringify({ dir: target, last: '2020-01-01' }))
  ;({ app, page } = await launch())
  await page.getByText('Folder cadangan tidak ditemukan').waitFor()
  await page.screenshot({ path: join(shots, '15-cadangan-gagal.png') })
  await button(page, 'Pengaturan').click()
  await button(page, 'Matikan').click()
  await page.getByText('Cadangan otomatis dimatikan').waitFor()
  await button(page, 'Tutup').click()
  assert.equal(await page.getByText('Folder cadangan tidak ditemukan').count(), 0)
  console.log('E2E lulus')
} catch (e) {
  await page.screenshot({ path: join(shots, 'gagal.png') }).catch(() => {})
  console.error(e)
  process.exitCode = 1
} finally {
  await app.close()
  server.close()
}
