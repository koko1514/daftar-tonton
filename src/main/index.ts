import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, safeStorage, shell } from 'electron'
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join, parse } from 'node:path'
import type { BackupStatus, Result, Settings, Title } from '../shared/types'
import { backup, backupDue, checkBackupDir, lastBackup, readBackupConfig, writeBackupConfig } from './backup'
import { AppError } from './errors'
import { copyData, readLocation, resolveDataDir, writeLocation } from './location'
import { refreshTitle, refreshTitles } from './refresh'
import { Store } from './store'
import { Tmdb } from './tmdb'
import { COVER_FILE, parseInput } from './validate'

// Hanya untuk pengujian; diabaikan pada aplikasi yang sudah dipasang.
const testDir = app.isPackaged ? undefined : process.env.DT_TEST_DIR
const testTmdb = app.isPackaged ? undefined : process.env.DT_TEST_TMDB
if (testDir) app.setPath('userData', testDir)

const userData = app.getPath('userData')
const keyFile = join(userData, 'tmdb-key.bin')
const locationFile = join(userData, 'location.json')
const backupFile = join(userData, 'backup.json')
const REFRESH_EVERY = 6 * 60 * 60 * 1000
const MAX_COVER = 15 * 1024 * 1024

let store: Store | undefined
let win: BrowserWindow | null = null

function data(): Store {
  if (!store) throw new AppError('Data belum siap.')
  return store
}

function readKey(): string | null {
  try {
    return safeStorage.decryptString(readFileSync(keyFile))
  } catch {
    return null
  }
}

const tmdb = new Tmdb(
  readKey,
  ((url: string, init?: RequestInit) => net.fetch(url, init)) as typeof fetch,
  testTmdb && `${testTmdb}/3`,
  testTmdb && `${testTmdb}/t/p`
)

protocol.registerSchemesAsPrivileged([{ scheme: 'cover', privileges: { standard: true, secure: true } }])

async function serveCover(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    if (url.host === 'local') {
      const name = url.pathname.slice(1)
      if (!COVER_FILE.test(name)) return new Response(null, { status: 400 })
      const type = name.endsWith('.jpg') ? 'image/jpeg' : name.endsWith('.png') ? 'image/png' : 'image/webp'
      const bytes = new Uint8Array(await readFile(join(data().coverDir, name)))
      return new Response(bytes, { headers: { 'content-type': type } })
    }
    if (url.host === 'tmdb') {
      const poster = await tmdb.poster(url.pathname, 'w185')
      return new Response(poster.bytes, { headers: { 'content-type': poster.type } })
    }
  } catch {
    // Antarmuka menampilkan cover pengganti.
  }
  return new Response(null, { status: 404 })
}

const notify = () => win?.webContents.send('changed')

function syncInBackground(title: Title): void {
  refreshTitle(data(), tmdb, title).then((changed) => changed && notify(), (e) => console.error('sync', e))
}

let refreshing = false
async function refreshAll(): Promise<void> {
  if (refreshing) return
  refreshing = true
  try {
    if (await refreshTitles(data(), tmdb)) notify()
  } catch (e) {
    // Misalnya folder data dipindahkan di tengah pembaruan; diulang pada jadwal berikutnya.
    console.error('refresh', e)
  } finally {
    refreshing = false
  }
}

let backupError: string | null = null
let backingUp: Promise<void> | null = null
/** Permintaan yang datang saat cadangan sedang dibuat ikut menunggu yang sama. */
function runBackup(dir: string): Promise<void> {
  backingUp ??= backup(data(), dir).then(
    (last) => {
      writeBackupConfig(backupFile, { dir, last })
      backupError = null
    },
    (e) => {
      backupError = e instanceof AppError ? e.message : 'Cadangan gagal dibuat.'
      throw e
    }
  ).finally(() => { backingUp = null })
  return backingUp
}

async function autoBackup(): Promise<void> {
  const config = readBackupConfig(backupFile)
  try {
    // Daftar kosong tidak dicadangkan, agar tidak menggeser cadangan yang berisi.
    if (!config || !backupDue(config) || !data().list().length) return
    await runBackup(config.dir)
  } catch (e) {
    console.error('autoBackup', e)
  }
  notify()
}

function backupStatus(): BackupStatus {
  const config = readBackupConfig(backupFile)
  const dir = config?.dir ?? null
  let last: string | null = null
  try {
    last = config && lastBackup(config)
  } catch {
    // Drive bisa terlepas saat dibaca.
  }
  const drive = (path: string) => parse(path).root.toLowerCase()
  return { dir, last, sameDrive: !!dir && drive(dir) === drive(data().dir), error: dir && backupError }
}

async function pickRawFolder(title: string): Promise<string | null> {
  const options: Electron.OpenDialogOptions = { title, properties: ['openDirectory', 'createDirectory'] }
  const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  return res.canceled ? null : res.filePaths[0] ?? null
}

async function pickFolder(title: string): Promise<string | null> {
  const dir = await pickRawFolder(title)
  return dir && resolveDataDir(dir)
}

/** Membuka data; pada pemakaian pertama, pengguna memilih lokasinya. Null berarti pengguna memilih keluar. */
async function openStore(): Promise<Store | null> {
  if (testDir) return new Store(join(testDir, 'data'))
  let dir = readLocation(locationFile)
  // Jangan diam-diam membuat daftar kosong bila folder lama hilang, misalnya drive belum terpasang.
  let problem = dir && !existsSync(dir) ? `Folder data tidak ditemukan:\n${dir}` : null
  for (;;) {
    if (dir && !problem) {
      try {
        const opened = new Store(dir)
        writeLocation(locationFile, dir)
        return opened
      } catch (e) {
        console.error('openStore', e)
        problem = `Folder ini tidak bisa dipakai:\n${dir}`
      }
    }
    const { response } = await dialog.showMessageBox({
      type: problem ? 'warning' : 'question',
      title: 'Daftar Tonton',
      message: problem ? 'Data tidak bisa dibuka' : 'Di mana daftar film Anda disimpan?',
      detail: problem
        ? `${problem}\n\nPilih folder lain, atau keluar dan coba lagi setelah drive-nya tersambung.`
        : 'Database dan cover akan disimpan di folder ini. Lokasinya bisa dipindahkan nanti lewat Pengaturan.',
      buttons: problem ? ['Pilih folder…', 'Keluar'] : ['Pilih folder…', 'Pakai lokasi bawaan', 'Keluar'],
      defaultId: 0,
      cancelId: problem ? 1 : 2,
      noLink: true
    })
    if (response === (problem ? 1 : 2)) return null
    const next = response === 0 ? await pickFolder('Pilih folder penyimpanan') : join(userData, 'data')
    if (next) [dir, problem] = [next, null]
  }
}

function handle<T>(channel: string, action: (...args: unknown[]) => T | Promise<T>): void {
  ipcMain.handle(channel, async (event, ...args): Promise<Result<T>> => {
    try {
      if (event.sender !== win?.webContents) throw new AppError('Permintaan ditolak.')
      return { ok: true, data: await action(...args) }
    } catch (e) {
      if (e instanceof AppError) return { ok: false, code: e.code, message: e.message }
      console.error(channel, e)
      return { ok: false, code: 'OTHER', message: 'Terjadi kesalahan. Coba lagi.' }
    }
  })
}

function registerIpc(): void {
  handle('list', () => data().list())
  handle('create', (input) => {
    const title = data().create(parseInput(input))
    syncInBackground(title)
    return title
  })
  handle('update', (id, input) => {
    const title = data().update(String(id), parseInput(input))
    syncInBackground(title)
    return title
  })
  handle('remove', (id) => {
    data().remove(String(id))
    return null
  })
  handle('search', (query) => {
    const q = typeof query === 'string' ? query.trim().slice(0, 200) : ''
    return q ? tmdb.search(q) : []
  })
  handle('pickCover', async () => {
    const res = await dialog.showOpenDialog(win!, {
      title: 'Pilih gambar cover',
      properties: ['openFile'],
      filters: [{ name: 'Gambar', extensions: ['jpg', 'jpeg', 'png', 'webp'] }]
    })
    const file = res.filePaths[0]
    if (res.canceled || !file) return null
    if (statSync(file).size > MAX_COVER) throw new AppError('Gambar terlalu besar. Batasnya 15 MB.')
    return data().addCover(await readFile(file))
  })
  handle('getSettings', (): Settings => ({ hasKey: readKey() !== null, dataDir: data().dir, version: app.getVersion(), backup: backupStatus() }))
  handle('saveKey', async (value) => {
    const key = typeof value === 'string' ? value.trim() : ''
    if (!key) throw new AppError('API key belum diisi.')
    if (!safeStorage.isEncryptionAvailable()) throw new AppError('Enkripsi Windows tidak tersedia, jadi API key tidak disimpan.')
    await tmdb.checkKey(key)
    writeFileSync(keyFile, safeStorage.encryptString(key))
    void refreshAll()
    return null
  })
  handle('clearKey', () => {
    rmSync(keyFile, { force: true })
    return null
  })
  handle('openDataDir', async () => {
    if (await shell.openPath(data().dir)) throw new AppError('Folder data tidak bisa dibuka.')
    return null
  })
  handle('moveDataDir', async () => {
    const to = await pickFolder('Pindahkan data ke folder')
    const from = data().dir
    if (!to || to === from) return null
    data().close()
    try {
      copyData(from, to)
      store = new Store(to)
      writeLocation(locationFile, to)
    } catch (e) {
      store = new Store(from)
      throw e instanceof AppError ? e : new AppError('Data gagal dipindahkan. Data lama tetap dipakai.')
    }
    return to
  })
  handle('pickBackupDir', async () => {
    const dir = await pickRawFolder('Pilih folder untuk cadangan')
    if (!dir) return null
    checkBackupDir(dir, data().dir)
    await backingUp?.catch(() => {})
    const before = backupError
    try {
      await runBackup(dir)
    } catch (e) {
      // Folder sebelumnya tetap dipakai.
      backupError = before
      throw e
    }
    notify()
    return dir
  })
  handle('backupNow', async () => {
    const config = readBackupConfig(backupFile)
    if (!config) throw new AppError('Pilih folder cadangan dulu.')
    try {
      await runBackup(config.dir)
    } finally {
      notify()
    }
    return null
  })
  handle('stopBackup', () => {
    writeBackupConfig(backupFile, null)
    backupError = null
    notify()
    return null
  })
  handle('openTmdb', async () => {
    await shell.openExternal('https://www.themoviedb.org/settings/api')
    return null
  })
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 560, minHeight: 480,
    title: 'Daftar Tonton', autoHideMenuBar: true, show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  })
  win.once('ready-to-show', () => win?.show())
  win.on('closed', () => (win = null))
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
}

async function start(): Promise<void> {
  if (app.isPackaged) Menu.setApplicationMenu(null)
  const opened = await openStore()
  if (!opened) return app.quit()
  store = opened
  store.cleanCovers()
  protocol.handle('cover', serveCover)
  registerIpc()
  createWindow()
  const routine = () => {
    void refreshAll()
    void autoBackup()
  }
  routine()
  setInterval(routine, REFRESH_EVERY)
}

// Satu jendela saja, agar dua proses tidak menulis ke database yang sama.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  // Dialog pemilihan folder ditutup sebelum jendela utama ada, jadi jangan keluar saat itu.
  app.on('window-all-closed', () => {
    if (store) app.quit()
  })
  app.whenReady().then(start).catch((e) => {
    console.error(e)
    if (!win) {
      dialog.showErrorBox('Daftar Tonton', 'Aplikasi gagal dibuka.')
      app.quit()
    }
  })
}
