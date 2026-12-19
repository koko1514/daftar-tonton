import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconX } from '@tabler/icons-react'
import type { Status, Title, TitleInput } from '../../shared/types'

export const STATUS: Record<Status, string> = {
  watching: 'Sedang ditonton',
  planned: 'Watchlist',
  completed: 'Selesai'
}

export const toInput = (t: Title, change: Partial<TitleInput> = {}): TitleInput => ({
  title: t.title, year: t.year, mediaType: t.mediaType, status: t.status, season: t.season, episode: t.episode,
  stoppedAt: t.stoppedAt,
  region: t.region, pinned: t.pinned,
  notes: t.notes, cover: { kind: 'keep' }, tmdb: null, ...change
})

export const localCover = (file: string | null) => file && `cover://local/${file}`
export const tmdbCover = (path: string | null) => path && `cover://tmdb${path}`

/** Cover, atau judulnya dalam bentuk poster bila gambar tidak ada. */
export function Cover({ src, title }: { src: string | null; title: string }) {
  const [failed, setFailed] = useState<string | null>(null)
  return (
    <span className="cover">
      {src && failed !== src
        ? <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
        : <span className="cover-blank" aria-hidden="true">{title || 'Tanpa cover'}</span>}
    </span>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <header className="modal-head">
        <h2>{title}</h2>
        <button type="button" className="icon-only" aria-label="Tutup" title="Tutup" onClick={onClose}><IconX aria-hidden /></button>
      </header>
      {children}
    </dialog>
  )
}
