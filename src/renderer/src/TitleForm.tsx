import { IconArrowLeft, IconPhoto, IconTrash } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import type { CoverChange, MediaType, SearchResult, Status, Title, TitleInput } from '../../shared/types'
import { isRegion, REGIONS, regionFromCountries, type Region } from '../../shared/organize'
import { episodeCount, regularSeasons } from '../../shared/progress'
import { Cover, localCover, STATUS, tmdbCover } from './ui'

interface Props {
  existing?: Title
  picked?: SearchResult
  initialTitle?: string
  initialStatus?: Status
  onSave: (input: TitleInput) => Promise<string | null>
  onDelete?: () => Promise<string | null>
  onBack?: () => void
}

const toNumber = (v: string) => (v.trim() === '' ? null : Number(v))

export function TitleForm({ existing, picked, initialTitle = '', initialStatus = 'planned', onSave, onDelete, onBack }: Props) {
  const fromTmdb = !!picked || !!existing?.tmdbId
  const [title, setTitle] = useState(existing?.title ?? picked?.title ?? initialTitle)
  const [year, setYear] = useState(String(existing?.year ?? picked?.year ?? ''))
  const [mediaType, setMediaType] = useState<MediaType>(existing?.mediaType ?? picked?.mediaType ?? 'movie')
  const [status, setStatus] = useState<Status>(existing?.status ?? initialStatus)
  const [season, setSeason] = useState(String(existing?.season ?? ''))
  const [episode, setEpisode] = useState(String(existing?.episode ?? ''))
  const [region, setRegion] = useState<Region | null>(existing?.region ?? null)
  const autoRegion = regionFromCountries(existing?.countries ?? null)
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [cover, setCover] = useState<CoverChange>({ kind: 'keep' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  const seasons = existing?.seasons ?? null
  const count = episodeCount(seasons, toNumber(season))
  // Catatan lama yang melebihi data TMDB tetap boleh disimpan.
  const maxEpisode = count === null ? 99999 : Math.max(count, existing?.episode ?? 0)
  const poster = tmdbCover(picked?.posterPath ?? existing?.posterPath ?? null)
  const src = cover.kind === 'file' ? localCover(cover.name)
    : cover.kind === 'none' ? poster
    : localCover(existing?.coverFile ?? null) ?? poster
  const hasManual = cover.kind === 'file' || (cover.kind === 'keep' && existing?.coverSource === 'manual')

  async function run(action: () => Promise<string | null>) {
    setBusy(true)
    setError(await action())
    setBusy(false)
  }

  async function pickCover() {
    const res = await window.api.pickCover()
    if (!res.ok) setError(res.message)
    else if (res.data) { setCover({ kind: 'file', name: res.data }); setError(null) }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void run(() => onSave({
      title, year: toNumber(year), mediaType, status, season: toNumber(season), episode: toNumber(episode),
      stoppedAt: existing?.stoppedAt ?? null, notes, region,
      pinned: status === 'planned' && !!existing?.pinned, cover,
      tmdb: picked ? { id: picked.tmdbId, posterPath: picked.posterPath } : null
    }))
  }

  return (
    <form className="title-form" onSubmit={submit}>
      <div className="form-cover">
        <Cover src={src} title={title} />
        <button type="button" onClick={pickCover}><IconPhoto aria-hidden />{src ? 'Ganti cover' : 'Upload cover'}</button>
        {hasManual && (
          <button type="button" className="quiet" onClick={() => setCover({ kind: 'none' })}>
            {poster ? 'Pakai cover TMDB' : 'Hapus cover'}
          </button>
        )}
      </div>
      <div className="fields">
        <label>Judul<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={300} /></label>
        <fieldset className="segments">
          <legend>Status</legend>
          {(Object.keys(STATUS) as Status[]).map((s) => (
            <label key={s}><input type="radio" name="status" checked={status === s} onChange={() => setStatus(s)} /><span>{STATUS[s]}</span></label>
          ))}
        </fieldset>
        <div className="row three">
          <label>Jenis
            <select value={mediaType} disabled={fromTmdb} onChange={(e) => setMediaType(e.target.value as MediaType)}>
              <option value="movie">Film</option><option value="tv">Series</option>
            </select>
          </label>
          <label>Tahun<input type="number" min={1870} max={2200} value={year} disabled={fromTmdb} onChange={(e) => setYear(e.target.value)} /></label>
          <label>Asal
            <select value={region ?? ''} onChange={(e) => setRegion(isRegion(e.target.value) ? e.target.value : null)}>
              <option value="">{fromTmdb ? `Otomatis${autoRegion ? ` (${REGIONS[autoRegion]})` : ''}` : 'Belum diatur'}</option>
              {Object.entries(REGIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        {mediaType === 'tv' && (
          <div className="row">
            <label>Season terakhir<input type="number" min={0} max={999} value={season} onChange={(e) => setSeason(e.target.value)} /></label>
            <label>Episode terakhir<input type="number" min={0} max={maxEpisode} value={episode} onChange={(e) => setEpisode(e.target.value)} /></label>
          </div>
        )}
        {mediaType === 'tv' && regularSeasons(seasons).length > 0 && (
          <p className="meta">Menurut TMDB: {regularSeasons(seasons).map((s) => `season ${s.number} ada ${s.episodes} episode`).join(', ')}.</p>
        )}
        <label>Catatan<textarea rows={3} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {onBack && <button type="button" className="quiet" onClick={onBack}><IconArrowLeft aria-hidden />Kembali ke pencarian</button>}
          {onDelete && (confirming
            ? <button type="button" className="danger" disabled={busy} onClick={() => run(onDelete)}><IconTrash aria-hidden />Ya, hapus permanen</button>
            : <button type="button" className="danger" onClick={() => setConfirming(true)}><IconTrash aria-hidden />Hapus</button>)}
          <button type="submit" className="primary" disabled={busy}>{existing ? 'Simpan perubahan' : 'Tambahkan'}</button>
        </div>
      </div>
    </form>
  )
}
