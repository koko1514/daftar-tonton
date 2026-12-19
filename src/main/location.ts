import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { AppError } from './errors'
import { COVER_DIR, DB_FILE } from './store'

const FOLDER = 'Daftar Tonton Data'

export function readLocation(file: string): string | null {
  try {
    const dir = (JSON.parse(readFileSync(file, 'utf8')) as { dataDir?: unknown }).dataDir
    return typeof dir === 'string' && dir ? dir : null
  } catch {
    return null
  }
}

export function writeLocation(file: string, dataDir: string): void {
  writeFileSync(file, JSON.stringify({ dataDir }, null, 2))
}

/** Data ditaruh di subfolder sendiri agar tidak bercampur dengan isi folder pilihan pengguna. */
export function resolveDataDir(picked: string): string {
  return existsSync(join(picked, DB_FILE)) || basename(picked) === FOLDER ? picked : join(picked, FOLDER)
}

/** Menyalin data ke folder baru. Data lama sengaja tidak dihapus. */
export function copyData(from: string, to: string): void {
  if (existsSync(join(to, DB_FILE))) throw new AppError('Folder itu sudah berisi data Daftar Tonton. Pilih folder lain.')
  mkdirSync(to, { recursive: true })
  cpSync(join(from, COVER_DIR), join(to, COVER_DIR), { recursive: true, preserveTimestamps: true })
  cpSync(join(from, DB_FILE), join(to, DB_FILE))
}
