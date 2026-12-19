import { IconDatabaseExport, IconExternalLink, IconFolder, IconFolderOpen, IconFolderSymlink, IconTrash } from '@tabler/icons-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { Result, Settings } from '../../shared/types'
import tmdbLogo from './assets/tmdb.svg'
import { Modal } from './ui'

const longDate = (date: string) => new Date(`${date}T00:00`).toLocaleDateString('id', { day: 'numeric', month: 'long', year: 'numeric' })

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null)

  const load = async () => {
    const res = await window.api.getSettings()
    if (res.ok) setSettings(res.data)
  }
  useEffect(() => void load(), [])

  async function run<T>(action: () => Promise<Result<T>>, done: (data: T) => string | null) {
    setBusy(true)
    const res = await action()
    const text = res.ok ? done(res.data) : res.message
    setMessage(text ? { text, error: !res.ok } : null)
    await load()
    setBusy(false)
  }
  function saveKey(e: FormEvent) {
    e.preventDefault()
    void run(() => window.api.saveKey(key), () => { setKey(''); return 'API key berfungsi dan sudah disimpan.' })
  }

  const backup = settings?.backup

  return (
    <Modal title="Pengaturan" onClose={onClose}>
      {message && <p className={message.error ? 'error' : 'notice'} role="status">{message.text}</p>}
      <section>
        <h3>Pencarian cover</h3>
        <p>{settings?.hasKey
          ? 'API key TMDB sudah tersimpan. Isi lagi hanya jika ingin menggantinya.'
          : 'Buat API key gratis di akun TMDB Anda, lalu tempel di sini.'}</p>
        <form className="inline" onSubmit={saveKey}>
          <label>API key TMDB<input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} /></label>
          <button className="primary" disabled={busy || !key.trim()}>Simpan key</button>
        </form>
        <div className="actions start">
          <button type="button" onClick={() => void window.api.openTmdb()}><IconExternalLink aria-hidden />Buka halaman API TMDB</button>
          {settings?.hasKey && <button type="button" className="danger" disabled={busy}
            onClick={() => run(window.api.clearKey, () => 'API key dihapus dari komputer ini.')}><IconTrash aria-hidden />Hapus key</button>}
        </div>
      </section>
      <section>
        <h3>Penyimpanan</h3>
        <p className="path">{settings?.dataDir}</p>
        <div className="actions start">
          <button type="button" onClick={() => run(window.api.openDataDir, () => null)}><IconFolderOpen aria-hidden />Buka folder data</button>
          <button type="button" disabled={busy} onClick={() => run(window.api.moveDataDir,
            (dir) => dir && `Data sekarang dipakai dari ${dir}. Salinan di folder lama tidak dihapus.`)}><IconFolderSymlink aria-hidden />Pindahkan data…</button>
        </div>
      </section>
      <section>
        <h3>Cadangan otomatis</h3>
        {backup?.dir ? (
          <>
            <p>Dibuat seminggu sekali saat aplikasi terbuka. Empat cadangan terbaru disimpan.</p>
            <p className="path">{backup.dir}</p>
            <p>{backup.last ? `Cadangan terakhir: ${longDate(backup.last)}.` : 'Belum ada cadangan di folder ini.'}</p>
            {backup.error && !message?.error && <p className="error">{backup.error}</p>}
            {backup.sameDrive && <p>Folder ini satu drive dengan daftar Anda. Kalau drive itu rusak, keduanya bisa hilang. Folder Google Drive atau flashdisk lebih aman.</p>}
          </>
        ) : <p>Pilih folder, lalu aplikasi menyalin daftar dan cover ke sana seminggu sekali. Pilih folder Google Drive atau flashdisk supaya tetap aman kalau laptop rusak.</p>}
        <div className="actions start">
          {backup?.dir && <button type="button" disabled={busy}
            onClick={() => run(window.api.backupNow, () => 'Cadangan sudah dibuat.')}><IconDatabaseExport aria-hidden />Cadangkan sekarang</button>}
          <button type="button" disabled={busy} onClick={() => run(window.api.pickBackupDir,
            (dir) => dir && 'Cadangan otomatis aktif, dan cadangan pertama sudah dibuat.')}><IconFolder aria-hidden />{backup?.dir ? 'Ganti folder…' : 'Pilih folder cadangan…'}</button>
          {backup?.dir && <button type="button" disabled={busy}
            onClick={() => run(window.api.stopBackup, () => 'Cadangan otomatis dimatikan. Cadangan yang sudah ada tidak dihapus.')}>Matikan</button>}
        </div>
      </section>
      <section>
        <h3>Tentang</h3>
        <p>Daftar Tonton {settings?.version}. Data dan gambar film berasal dari TMDB.</p>
        <img className="tmdb-logo" src={tmdbLogo} alt="TMDB" />
        <p lang="en">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </section>
    </Modal>
  )
}
