import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { join, relative, resolve, isAbsolute } from 'node:path'
import { AppError } from './errors'
import { COVER_DIR, DB_FILE, type Store } from './store'

export const BACKUP_FOLDER = 'Daftar Tonton Cadangan'
const KEEP = 4
const EVERY_DAYS = 7
const DAY = 86_400_000
const TEMP = 'sedang-dibuat'
/** Hanya folder bernama tanggal yang dianggap cadangan, jadi file lain milik pengguna tidak pernah dihapus. */
const DATED = /^\d{4}-\d{2}-\d{2}$/

const GUIDE = `CARA MEMULIHKAN DAFTAR TONTON

Setiap folder bertanggal di sini berisi daftar dan cover yang lengkap.

1. Tutup aplikasi Daftar Tonton.
2. Salin folder bertanggal yang Anda inginkan ke tempat lain, misalnya ke drive D.
   Jangan memakai folder di sini secara langsung, karena cadangan lama dihapus otomatis.
3. Ganti nama folder data yang sekarang dipakai, bila masih ada.
4. Buka aplikasinya. Saat diminta, pilih folder hasil salinan tadi.

API key TMDB tidak ikut dicadangkan, jadi mungkin perlu diisi lagi di Pengaturan.
`

const pad = (n: number) => String(n).padStart(2, '0')
const dateName = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export interface BackupConfig { dir: string; last: string | null }

export function readBackupConfig(file: string): BackupConfig | null {
  try {
    const { dir, last } = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    return typeof dir === 'string' && dir ? { dir, last: typeof last === 'string' && DATED.test(last) ? last : null } : null
  } catch {
    return null
  }
}

export function writeBackupConfig(file: string, config: BackupConfig | null): void {
  if (config) writeFileSync(file, JSON.stringify(config, null, 2))
  else rmSync(file, { force: true })
}

/** Nama cadangan yang lengkap, dari yang terlama. */
export function listBackups(dir: string): string[] {
  const root = join(dir, BACKUP_FOLDER)
  if (!existsSync(root)) return []
  return readdirSync(root).filter((name) => DATED.test(name) && existsSync(join(root, name, DB_FILE))).sort()
}

/** Saat drive-nya dilepas, dipakai tanggal yang tercatat di laptop. */
export function lastBackup({ dir, last }: BackupConfig): string | null {
  return existsSync(dir) ? listBackups(dir).at(-1) ?? null : last
}

export function backupDue(config: BackupConfig, now = new Date()): boolean {
  const last = lastBackup(config)
  return !last || Date.parse(dateName(now)) - Date.parse(last) >= EVERY_DAYS * DAY
}

/** Cadangan di dalam folder data akan ikut hilang bersamanya. */
export function checkBackupDir(dir: string, dataDir: string): void {
  const path = relative(resolve(dataDir), resolve(dir))
  if (!path || (!path.startsWith('..') && !isAbsolute(path)))
    throw new AppError('Pilih folder di luar folder data, supaya cadangannya tidak ikut hilang.')
}

export async function backup(store: Store, dir: string, now = new Date()): Promise<string> {
  if (!existsSync(dir)) throw new AppError(`Folder cadangan tidak ditemukan: ${dir}. Sambungkan drive-nya atau pilih folder lain.`)
  const root = join(dir, BACKUP_FOLDER)
  const temp = join(root, TEMP)
  const name = dateName(now)
  try {
    rmSync(temp, { recursive: true, force: true })
    mkdirSync(join(temp, COVER_DIR), { recursive: true })
    const covers = store.snapshot(join(temp, DB_FILE))
    for (const cover of covers) {
      await copyFile(join(store.coverDir, cover), join(temp, COVER_DIR, cover)).catch((e: NodeJS.ErrnoException) => {
        // Cover bisa terganti selama penyalinan; aplikasi mengunduhnya lagi bila perlu.
        if (e.code !== 'ENOENT') throw e
      })
    }
    // Cadangan lama baru diganti setelah yang baru lengkap.
    rmSync(join(root, name), { recursive: true, force: true })
    renameSync(temp, join(root, name))
    writeFileSync(join(root, 'CARA MEMULIHKAN.txt'), GUIDE.replaceAll('\n', '\r\n'))
    for (const old of listBackups(dir).slice(0, -KEEP))
      if (resolve(root, old) !== resolve(store.dir)) rmSync(join(root, old), { recursive: true, force: true })
  } catch (e) {
    console.error('backup', e)
    throw new AppError(`Cadangan gagal dibuat di ${dir}. Pastikan foldernya bisa ditulis dan ruangnya cukup.`)
  }
  return name
}
