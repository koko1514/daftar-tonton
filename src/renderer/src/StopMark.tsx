import { IconCheck, IconPlayerPause, IconTrash } from '@tabler/icons-react'
import { useState, type FormEvent } from 'react'
import { formatTime, parseTime } from '../../shared/time'

interface Props {
  title: string
  /** Misalnya "Episode 5"; kosong untuk film. */
  part: string
  seconds: number | null
  onSave: (seconds: number | null) => Promise<void>
}

/** Penanda menit terakhir bila tontonan terputus di tengah. */
export function StopMark({ title, part, seconds, onSave }: Props) {
  const [text, setText] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)

  async function save(value: number | null) {
    await onSave(value)
    setText(null)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    const value = parseTime(text ?? '')
    if (value === null) setInvalid(true)
    else void save(value)
  }

  if (text === null) {
    return (
      <button type="button" className={seconds === null ? 'stop-mark' : 'stop-mark set'}
        aria-label={seconds === null ? `Tandai menit ${title}` : `Ubah menit ${title}, berhenti di ${formatTime(seconds)}`}
        onClick={() => { setInvalid(false); setText(seconds === null ? '' : formatTime(seconds)) }}>
        <IconPlayerPause aria-hidden />
        {seconds === null ? 'Tandai menit' : `${part ? `${part} berhenti` : 'Berhenti'} di ${formatTime(seconds)}`}
      </button>
    )
  }
  return (
    <form className="stop-form" onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && setText(null)}>
      <div>
        <input autoFocus value={text} placeholder="15:20" maxLength={9} aria-label={`Berhenti di menit berapa, ${title}`}
          aria-invalid={invalid} onFocus={(e) => e.target.select()} onChange={(e) => { setText(e.target.value); setInvalid(false) }} />
        <button type="submit" className="tinted" aria-label="Simpan menit" title="Simpan menit"><IconCheck aria-hidden /></button>
        {seconds !== null && <button type="button" className="danger" aria-label="Hapus penanda menit" title="Hapus penanda menit"
          onClick={() => void save(null)}><IconTrash aria-hidden /></button>}
      </div>
      {invalid && <p className="error" role="alert">Tulis seperti 15:20 atau 1:05:20.</p>}
    </form>
  )
}
