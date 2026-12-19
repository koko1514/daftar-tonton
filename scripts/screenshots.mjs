// Membuat screenshot README dengan judul fiktif, cover buatan sendiri, dan TMDB tiruan.
// Pakai: npm run build && npm run screenshots (butuh Microsoft Edge untuk menggambar cover).
import { _electron, chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import electronPath from 'electron'

const out = join(import.meta.dirname, '..', 'docs', 'images')
mkdirSync(out, { recursive: true })

const circle = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`
const rect = (x, y, w, h, fill, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${more}/>`
const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`
const line = (d, stroke, width) => path(d, 'none', `stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`)
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')

// Kanvas 400 x 600. `at` adalah tinggi baris pertama judul.
const TITLES = [
  { title: 'Moonlit Noodle Shop', type: 'tv', year: 2025, country: 'KR', seasons: [12, 12], at: 70, ink: '#ffe9c7', bg: ['#1c2350', '#6b3a63'],
    art: circle(290, 210, 62, '#ffe3a3') + rect(60, 350, 280, 250, '#2a1a35') + path('M40 350 L360 350 L335 295 L65 295Z', '#d8543f')
      + times(5, (i) => rect(70 + i * 56, 295, 28, 55, '#f4d9b0')) + rect(90, 385, 220, 110, '#ffc765') + rect(195, 385, 8, 110, '#2a1a35')
      + times(3, (i) => circle(100 + i * 100, 372, 15, '#ff7a4d')) + rect(75, 510, 250, 18, '#8a4b3c') },
  { title: 'Rooftop Signal', type: 'tv', year: 2024, country: 'JP', seasons: [10, 8], at: 75, ink: '#fff4e0', bg: ['#ff8d5c', '#ffd08a'],
    art: circle(200, 300, 95, '#fff0c9') + times(6, (i) => rect(i * 70, 430 - (i * 53) % 90, 64, 300, '#4b2d52')) + line('M200 470 L200 235 M165 270 L235 270 M175 300 L225 300', '#2c1a38', 8)
      + times(3, (i) => line(`M${235 + i * 24} ${262 - i * 22} A ${50 + i * 30} ${50 + i * 30} 0 0 1 ${235 + i * 24} ${308 + i * 22}`, '#c8443f', 7)) + rect(0, 480, 400, 120, '#2c1a38') },
  { title: 'The Last Lighthouse', type: 'movie', year: 2023, country: 'US', at: 75, ink: '#f3f6ee', bg: ['#0f2d3d', '#3f7f86'],
    art: path('M205 262 L-40 150 L-40 350Z', '#ffe79a', 'opacity=".45"') + path('M180 290 L230 290 L250 500 L160 500Z', '#f0ede2') + path('M175 340 L235 340 L240 385 L170 385Z M167 430 L243 430 L247 470 L163 470Z', '#c94c3d')
      + rect(182, 240, 46, 50, '#ffe79a') + path('M172 240 L238 240 L205 208Z', '#c94c3d') + path('M60 600 Q200 440 360 600Z', '#13232b')
      + times(3, (i) => line(`M-20 ${545 + i * 22} q50 -22 100 0 t100 0 t100 0 t100 0 t100 0`, '#7fb7b5', 5)) },
  { title: 'Paper Dynasty', type: 'tv', year: 2025, country: 'CN', seasons: [24], at: 75, ink: '#5a1512', bg: ['#f3dfb8', '#e2a76f'],
    art: circle(200, 290, 100, '#c5392c') + times(3, (i) => path(`M${70 + i * 35} ${470 - i * 75} Q200 ${425 - i * 75} ${330 - i * 35} ${470 - i * 75} L${350 - i * 35} ${445 - i * 75} Q200 ${375 - i * 75} ${50 + i * 35} ${445 - i * 75}Z`, '#4a1713')
      + rect(105 + i * 35, 455 - i * 75, 190 - i * 70, 50, '#8e2a20')) + rect(60, 500, 280, 100, '#4a1713') + rect(175, 515, 50, 85, '#f3dfb8') },
  { title: 'Kereta Malam', type: 'tv', year: 2024, country: 'ID', seasons: [8], at: 75, ink: '#d9f0e4', bg: ['#071a24', '#1d5a55'],
    art: times(18, (i) => circle((i * 83) % 400, 130 + (i * 47) % 150, 2.5, '#d9f0e4')) + path('M0 400 L110 260 L200 360 L290 240 L400 390 L400 600 L0 600Z', '#0d3538')
      + rect(0, 415, 400, 85, '#e9a23b') + times(5, (i) => rect(18 + i * 78, 432, 54, 34, '#fff3cf', 'rx="5"')) + rect(0, 482, 400, 8, '#8a3f23') + times(8, (i) => circle(30 + i * 50, 508, 11, '#04100f')) + rect(0, 519, 400, 6, '#7a9b93') },
  { title: 'Winter Semester', type: 'tv', year: 2026, country: 'KR', seasons: [16], at: 75, ink: '#21405e', bg: ['#dcebf3', '#9fc2d8'],
    art: path('M0 440 Q200 380 400 440 L400 600 L0 600Z', '#ffffff') + line('M120 450 L120 250 M120 340 L70 285 M120 320 L175 260 M120 290 L90 245', '#3d4a5c', 10) + rect(225, 300, 120, 145, '#b8584a') + path('M210 300 L360 300 L285 245Z', '#7c342d')
      + times(4, (i) => rect(245 + (i % 2) * 50, 320 + Math.floor(i / 2) * 50, 28, 32, '#ffe3a0')) + times(26, (i) => circle((i * 97) % 400, 160 + (i * 61) % 400, 4 + i % 3, '#ffffff')) },
  { title: 'Orbit of Two', type: 'movie', year: 2025, country: 'US', at: 80, ink: '#f7e7ff', bg: ['#150f33', '#57307d'],
    art: times(24, (i) => circle((i * 71) % 400, (i * 113) % 600, 2, '#fff')) + `<ellipse cx="200" cy="350" rx="165" ry="62" fill="none" stroke="#cfa8ff" stroke-width="4" transform="rotate(-24 200 350)"/>` + circle(200, 350, 78, '#ff9d6b') + path('M122 350 A78 78 0 0 0 278 350Z', '#d95f59') + circle(345, 270, 24, '#8fe0e8') + circle(62, 432, 18, '#ffe08a') },
  { title: 'Jade Courier', type: 'tv', year: 2024, country: 'CN', seasons: [30], at: 75, ink: '#f2f5dc', bg: ['#1b5e4b', '#8fc19a'],
    art: circle(285, 215, 48, '#f5ecc0') + path('M-20 430 L90 230 L190 420Z', '#2f7d63') + path('M110 440 L240 260 L380 440Z', '#256a55') + path('M0 430 Q200 390 400 430 L400 600 L0 600Z', '#123f35') + line('M60 600 Q230 540 160 490 T250 415', '#e7dca6', 16) + circle(163, 462, 13, '#f2f5dc') + path('M143 515 L183 515 L170 472 L156 472Z', '#c8443f') },
  { title: 'Goldfish Summer', type: 'movie', year: 2022, country: 'JP', at: 75, ink: '#0d4a63', bg: ['#c9f1ee', '#5cbccb'],
    art: [[130, 270, 1], [255, 370, -1], [140, 480, 1]].map(([x, y, s]) => `<g transform="translate(${x} ${y}) scale(${s} 1)"><path d="M-45 0 L-100 -38 L-84 0 L-100 38Z" fill="#ffb36b"/><ellipse rx="62" ry="34" fill="#f2643d"/><circle cx="34" cy="-7" r="6" fill="#222"/></g>`).join('') + times(9, (i) => circle(40 + (i * 89) % 330, 200 + (i * 67) % 360, 6 + i % 4 * 3, '#ffffff', 'opacity=".55"')) },
  { title: 'Room 404B', type: 'tv', year: 2026, country: 'KR', seasons: [8], at: 80, ink: '#ffd9d2', bg: ['#1a0d12', '#5c1a27'],
    art: path('M0 600 L120 480 L280 480 L400 600Z', '#2b1118') + rect(120, 210, 160, 270, '#8c2b36') + rect(134, 224, 132, 256, '#12070a') + path('M134 224 L222 246 L222 500 L134 480Z', '#b63b45') + circle(208, 370, 7, '#ffd27a') + path('M222 480 L266 480 L330 600 L230 600Z', '#ffd27a', 'opacity=".35"') },
  { title: 'Harbour Street', type: 'movie', year: 2021, country: 'GB', at: 75, ink: '#fff3dc', bg: ['#34506b', '#e0a584'],
    art: times(5, (i) => rect(i * 80, 265 + (i * 37) % 60, 78, 250, ['#c8553d', '#f0c987', '#588b8b', '#f2e3cf', '#9b4a52'][i]) + times(6, (j) => rect(i * 80 + 14 + (j % 2) * 30, 345 + Math.floor(j / 2) * 45, 18, 26, '#26374a'))) + rect(0, 490, 400, 110, '#22394c') + path('M130 530 L270 530 L245 565 L155 565Z', '#f2e3cf') + path('M200 525 L200 440 L250 515Z', '#c8553d') },
  { title: 'Mango Season', type: 'tv', year: 2023, country: 'TH', seasons: [10], at: 75, ink: '#5c2c06', bg: ['#ffe27a', '#f7a13c'],
    art: line('M200 180 Q215 240 200 290', '#5e6b23', 9) + path('M205 235 Q290 190 330 245 Q260 275 205 235Z', '#5f9436') + path('M200 285 Q320 290 305 410 Q285 520 190 510 Q90 490 105 385 Q120 290 200 285Z', '#f4672e') + path('M200 285 Q150 340 175 505 Q90 490 105 385 Q120 290 200 285Z', '#ffb52e') }
]
const svg = (t) => {
  const words = t.title.split(' ')
  const rows = words.length > 2 ? [words.slice(0, -1).join(' '), words.at(-1)] : words
  const size = Math.min(62, 620 / Math.max(...rows.map((r) => r.length)))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient></defs>
    ${rect(0, 0, 400, 600, 'url(#g)')}${t.art}<g fill="${t.ink}" font-family="Georgia" font-weight="700" font-size="${size}" text-anchor="middle">
    ${rows.map((r, i) => `<text x="200" y="${t.at + i * size * 1.02}">${r}</text>`).join('')}</g></svg>`
}

const edge = await chromium.launch({ channel: 'msedge' })
const canvas = await edge.newPage({ viewport: { width: 400, height: 600 } })
for (const [i, t] of TITLES.entries()) {
  t.id = i + 1
  t.poster = `/cover${t.id}.png`
  await canvas.setContent(`<style>body{margin:0}svg{display:block}</style>${svg(t)}`)
  t.png = await canvas.screenshot()
}
await edge.close()

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x')
  const cover = TITLES.find((t) => url.pathname.endsWith(t.poster))
  if (cover) return res.setHeader('content-type', 'image/png').end(cover.png)
  const json = (body) => res.setHeader('content-type', 'application/json').end(JSON.stringify(body))
  const date = (t) => (t.type === 'tv' ? { name: t.title, original_name: t.title, first_air_date: `${t.year}-03-01` } : { title: t.title, original_title: t.title, release_date: `${t.year}-03-01` })
  if (url.pathname === '/3/search/multi') {
    const query = url.searchParams.get('query').toLowerCase()
    return json({ results: TITLES.filter((t) => t.title.toLowerCase().includes(query)).map((t) => ({ media_type: t.type, id: t.id, poster_path: t.poster, ...date(t) })) })
  }
  const [, type, id] = /^\/3\/(tv|movie)\/(\d+)$/.exec(url.pathname) ?? []
  const t = TITLES.find((x) => x.type === type && x.id === Number(id))
  json(t ? { ...date(t), poster_path: t.poster, origin_country: [t.country], status: 'Ended', seasons: t.seasons?.map((n, i) => ({ season_number: i + 1, episode_count: n })) } : {})
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))

const dir = mkdtempSync(join(tmpdir(), 'dt-gambar-'))
const env = { ...process.env, DT_TEST_DIR: dir, DT_TEST_TMDB: `http://127.0.0.1:${server.address().port}` }
delete env.ELECTRON_RUN_AS_NODE
const app = await _electron.launch({ executablePath: electronPath, args: ['--force-device-scale-factor=1.5', '.'], env })
try {
  const page = await app.firstWindow()
  page.setDefaultTimeout(10_000)
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.getByText('Belum ada yang sedang ditonton').waitFor()
  const button = (name, exact = true) => page.getByRole('button', { name, exact })
  const tab = (i) => page.locator('nav button').nth(i).click()
  const shot = async (name) => {
    await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))
    await page.waitForTimeout(500)
    await page.screenshot({ path: join(out, name) })
  }

  const add = (title, change) => page.evaluate(async ([t, change]) => {
    const res = await window.api.create({ title: t.title, year: t.year, mediaType: t.type, season: null, episode: null, stoppedAt: null,
      notes: '', region: null, pinned: false, cover: { kind: 'keep' }, tmdb: { id: t.id, posterPath: t.poster }, ...change })
    if (!res.ok) throw new Error(res.message)
  }, [(({ title, year, type, id, poster }) => ({ title, year, type, id, poster }))(TITLES.find((t) => t.title === title)), change])

  await page.evaluate(() => window.api.saveKey('kunci-contoh'))
  const planned = ['Mango Season', 'Goldfish Summer', 'Room 404B', 'Jade Courier', 'Winter Semester']
  for (const title of planned) await add(title, { status: 'planned' })
  for (const title of ['Harbour Street', 'Orbit of Two']) await add(title, { status: 'planned', pinned: true })
  await add('Kereta Malam', { status: 'watching', season: 1, episode: 3 })
  await add('Paper Dynasty', { status: 'watching', season: 1, episode: 17 })
  await add('The Last Lighthouse', { status: 'watching', stoppedAt: 2530 })
  await add('Rooftop Signal', { status: 'watching', season: 1, episode: 10 })
  await add('Moonlit Noodle Shop', { status: 'watching', season: 1, episode: 7, stoppedAt: 920, notes: 'Berhenti waktu tokonya baru buka lagi. Lanjut bareng adik.' })
  await page.reload()
  await page.waitForFunction(() => document.querySelectorAll('.card img').length === 5)
  await button('Ubah Moonlit Noodle Shop').hover()
  await shot('sedang-ditonton.png')

  await tab(1)
  await page.mouse.move(0, 0)
  await page.waitForFunction(() => document.querySelectorAll('.card img').length === 7)
  await shot('watchlist.png')
  await page.getByLabel('Kelompokkan').selectOption('region')
  await page.emulateMedia({ colorScheme: 'light' })
  await button('Korea 2').click()
  await page.mouse.move(0, 0)
  await shot('kelompok.png')

  await page.emulateMedia({ colorScheme: 'dark' })
  await button('Tambah judul').click()
  await page.getByLabel('Judul film atau series').fill('se')
  await page.locator('.results img').first().waitFor()
  await shot('tambah-judul.png')
  console.log('Screenshot tersimpan di docs/images')
} finally {
  await app.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
