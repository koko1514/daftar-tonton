import { IconCheck, IconPlayerPlay, IconPlayerTrackNext, IconPlus, IconStar, IconStarFilled } from '@tabler/icons-react'
import { REGIONS, regionOf } from '../../shared/organize'
import { nextEpisode, progressText, totalText, watchedCount } from '../../shared/progress'
import type { Title, TitleInput } from '../../shared/types'
import { StopMark } from './StopMark'
import { Cover, localCover } from './ui'

interface Props {
  t: Title
  onOpen: () => void
  onQuick: (change: Partial<TitleInput>) => Promise<void>
}

export function Card({ t, onOpen, onQuick }: Props) {
  const next = t.status === 'watching' && t.mediaType === 'tv' ? nextEpisode(t) : null
  // Episode 0 berarti season sebelumnya baru selesai.
  const nextSeason = next?.episode === 0 ? next.season : null
  const finished = t.status === 'watching' && t.mediaType === 'tv' && !next
  const canStop = t.stoppedAt !== null || (t.status === 'watching' && (t.mediaType === 'movie' || (next && nextSeason === null)))
  const total = t.mediaType === 'tv' && totalText(t.seasons)
  const progress = t.mediaType === 'tv' && (progressText(t) || (t.status === 'watching' && 'Belum ditonton'))
  const count = progress ? watchedCount(t) : null
  const region = regionOf(t)
  const meta = [t.mediaType === 'tv' ? 'Series' : 'Film', t.year, region && REGIONS[region]].filter(Boolean).join(' · ')

  return (
    <li className="card">
      <button type="button" className="card-open" onClick={onOpen} aria-label={`Ubah ${t.title}`} aria-description={t.notes || undefined}>
        <Cover src={localCover(t.coverFile)} title={t.title} />
        {t.notes && <span className="note" aria-hidden="true">{t.notes}</span>}
      </button>
      {t.status === 'planned' && (
        <button type="button" className={t.pinned ? 'pin on' : 'pin'} aria-pressed={t.pinned}
          aria-label={`Prioritas ${t.title}`} title={t.pinned ? 'Hapus dari prioritas' : 'Jadikan prioritas'}
          onClick={() => onQuick({ pinned: !t.pinned })}>
          {t.pinned ? <IconStarFilled aria-hidden /> : <IconStar aria-hidden />}
        </button>
      )}
      <h3 title={t.title}>{t.title}</h3>
      <p className="meta">{meta}</p>
      {total && <p className="meta">{total}</p>}
      {progress && <p className="progress">{progress}</p>}
      {count && <progress value={count.watched} max={count.total}
        aria-label={`${count.watched} dari ${count.total} episode sudah ditonton`} title={`${count.watched} dari ${count.total} episode sudah ditonton`} />}
      {canStop && <StopMark title={t.title} part={next && nextSeason === null ? `Episode ${next.episode}` : ''} seconds={t.stoppedAt}
        onSave={(stoppedAt) => onQuick({ stoppedAt })} />}
      <div className={nextSeason === null ? 'card-actions' : 'card-actions stacked'}>
        {t.status === 'planned' && <button type="button" className="tinted" onClick={() => onQuick({ status: 'watching' })}><IconPlayerPlay aria-hidden />Mulai nonton</button>}
        {next && nextSeason !== null &&
          <button type="button" className="tinted" aria-label={`Lanjut season ${nextSeason} ${t.title}`} onClick={() => onQuick(next)}><IconPlayerTrackNext aria-hidden />Lanjut season {nextSeason}</button>}
        {next && nextSeason === null &&
          <button type="button" className="tinted" aria-label={`Tambah satu episode ${t.title}`} onClick={() => onQuick(next)}><IconPlus aria-hidden />Episode</button>}
        {t.status === 'watching' && <button type="button" className={finished ? 'tinted' : undefined} onClick={() => onQuick({ status: 'completed' })}><IconCheck aria-hidden />Selesai</button>}
      </div>
    </li>
  )
}
