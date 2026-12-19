import { useEffect, useState } from 'react'
import type { ErrorCode, SearchResult, Status, TitleInput } from '../../shared/types'
import { TitleForm } from './TitleForm'
import { Cover, Modal, tmdbCover } from './ui'

interface Props {
  status: Status
  onSave: (input: TitleInput) => Promise<string | null>
  onClose: () => void
  onSettings: () => void
}
type Search =
  | { state: 'idle' | 'loading' }
  | { state: 'done'; results: SearchResult[] }
  | { state: 'error'; code: ErrorCode; message: string }

export function AddDialog({ status, onSave, onClose, onSettings }: Props) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState<Search>({ state: 'idle' })
  const [choice, setChoice] = useState<SearchResult | 'manual' | null>(null)
  const name = query.trim()

  useEffect(() => {
    if (!name) return setSearch({ state: 'idle' })
    let stale = false
    setSearch({ state: 'loading' })
    const timer = setTimeout(async () => {
      const res = await window.api.search(name)
      if (stale) return
      setSearch(res.ok ? { state: 'done', results: res.data } : { state: 'error', code: res.code, message: res.message })
    }, 400)
    return () => { stale = true; clearTimeout(timer) }
  }, [name])

  if (choice) {
    return (
      <Modal title="Tambah judul" onClose={onClose}>
        <TitleForm picked={choice === 'manual' ? undefined : choice} initialTitle={name} initialStatus={status}
          onSave={onSave} onBack={() => setChoice(null)} />
      </Modal>
    )
  }
  return (
    <Modal title="Tambah judul" onClose={onClose}>
      <label className="search-field">Judul film atau series
        <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200} />
      </label>
      <div className="search-state" aria-live="polite">
        {search.state === 'loading' && <p>Mencari…</p>}
        {search.state === 'done' && search.results.length === 0 && <p>Tidak ada hasil untuk “{name}”.</p>}
        {search.state === 'error' && <p className="error">{search.message}</p>}
        {search.state === 'error' && (search.code === 'NO_KEY' || search.code === 'BAD_KEY') &&
          <button type="button" onClick={onSettings}>Buka Pengaturan</button>}
      </div>
      {search.state === 'done' && search.results.length > 0 && (
        <ul className="results">
          {search.results.map((r) => (
            <li key={`${r.mediaType}${r.tmdbId}`}>
              <button type="button" onClick={() => setChoice(r)}>
                <Cover src={tmdbCover(r.posterPath)} title={r.title} />
                <strong>{r.title}</strong>
                {r.originalTitle && r.originalTitle !== r.title && <small>{r.originalTitle}</small>}
                <small>{r.mediaType === 'tv' ? 'Series' : 'Film'}{r.year && `, ${r.year}`}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {name && <button type="button" className="quiet" onClick={() => setChoice('manual')}>Tambah “{name}” secara manual</button>}
    </Modal>
  )
}
