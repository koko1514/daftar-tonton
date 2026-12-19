const MAX = 24 * 3600

/**
 * Membaca posisi tontonan menjadi detik: "15:20", "1:05:20", atau "15" (menit).
 * Titik juga diterima sebagai pemisah. Null bila tidak valid.
 */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(/[:.]/)
  if (parts.length > 3 || !parts.every((p) => /^\d{1,3}$/.test(p))) return null
  const numbers = parts.map(Number)
  const [h, m, s] = numbers.length === 3 ? numbers as [number, number, number]
    : [0, numbers[0]!, numbers[1] ?? 0]
  if (s > 59 || (numbers.length === 3 && m > 59)) return null
  const total = h * 3600 + m * 60 + s
  return total > 0 && total <= MAX ? total : null
}

export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}
