import { IconPlus, IconSearch, IconSettings } from '@tabler/icons-react'
import { useCallback, useEffect, useState } from 'react'
import type { Status, Title, TitleInput } from '../../shared/types'
import { GROUPS, groupTitles, SORTS, sortTitles, type Group, type Sort } from '../../shared/organize'
import { AddDialog } from './AddDialog'
import { SettingsDialog } from './SettingsDialog'
import { Card } from './Card'
import { TitleForm } from './TitleForm'
import { Modal, STATUS, toInput } from './ui'

const EMPTY: Record<Status, string> = {
  watching: 'Belum ada yang sedang ditonton. Tambahkan judul, atau pilih “Mulai nonton” dari Watchlist.',
  planned: 'Watchlist masih kosong. Tambahkan film atau series yang ingin Anda tonton nanti.',
  completed: 'Judul yang Anda tandai selesai akan muncul di sini.'
}
const saved = <T extends string>(key: string, options: Record<T, string>, fallback: T): T => {
  const value = localStorage.getItem(key)
  return value !== null && Object.hasOwn(options, value) ? (value as T) : fallback
}

type Open = { view: 'add' | 'settings' } | { view: 'edit'; title: Title } | null

export function App() {
  const [titles, setTitles] = useState<Title[] | null>(null)
  const [tab, setTab] = useState<Status>('watching')
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<Sort>(() => saved('sort', SORTS, 'updated'))
  const [group, setGroup] = useState<Group>(() => saved('group', GROUPS, 'none'))
  useEffect(() => localStorage.setItem('sort', sort), [sort])
  useEffect(() => localStorage.setItem('group', group), [group])
  // Kelompok yang dipilih lewat tombol di atas daftar, diingat per jenis pengelompokan.
  const [pick, setPick] = useState(() => localStorage.getItem(`pick-${group}`) ?? 'all')
  useEffect(() => setPick(localStorage.getItem(`pick-${group}`) ?? 'all'), [group])
  const choose = (key: string) => {
    localStorage.setItem(`pick-${group}`, key)
    setPick(key)
  }
  const [open, setOpen] = useState<Open>(null)
  const [error, setError] = useState<string | null>(null)

  const [backupError, setBackupError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [res, settings] = await Promise.all([window.api.list(), window.api.getSettings()])
    if (settings.ok) setBackupError(settings.data.backup.error)
    if (res.ok) setTitles(res.data)
    else setError(res.message)
  }, [])
  useEffect(() => {
    void load()
    return window.api.onChanged(() => void load())
  }, [load])

  async function create(input: TitleInput) {
    const res = await window.api.create(input)
    if (!res.ok) return res.message
    setTab(input.status)
    setFilter('')
    setOpen(null)
    await load()
    return null
  }
  async function update(t: Title, input: TitleInput) {
    const res = await window.api.update(t.id, input)
    if (!res.ok) return res.message
    setOpen(null)
    await load()
    return null
  }
  async function remove(t: Title) {
    const res = await window.api.remove(t.id)
    if (!res.ok) return res.message
    setOpen(null)
    await load()
    return null
  }
  const quick = async (t: Title, change: Partial<TitleInput>) => setError(await update(t, toInput(t, change)))

  const term = filter.trim().toLocaleLowerCase('id')
  const inTab = titles?.filter((t) => t.status === tab) ?? []
  const shown = inTab.filter((t) => t.title.toLocaleLowerCase('id').includes(term))
  const allSections = groupTitles(sortTitles(shown, sort), group)
  // Kelompok yang kosong di daftar ini, misalnya karena pencarian, kembali menampilkan semua.
  const active = allSections.some((s) => s.key === pick) ? pick : 'all'
  const sections = active === 'all' ? allSections : allSections.filter((s) => s.key === active)

  return (
    <>
      <header className="top">
        <h1>Daftar Tonton</h1>
        <button type="button" className="tinted" onClick={() => setOpen({ view: 'settings' })}><IconSettings aria-hidden />Pengaturan</button>
        <button type="button" className="primary" onClick={() => setOpen({ view: 'add' })}><IconPlus aria-hidden />Tambah judul</button>
      </header>
      <div className="bar">
        <nav aria-label="Daftar">
          {(Object.keys(STATUS) as Status[]).map((s) => (
            <button type="button" key={s} aria-current={tab === s ? 'page' : undefined} onClick={() => setTab(s)}>
              {STATUS[s]} <span className="count">{titles?.filter((t) => t.status === s).length ?? 0}</span>
            </button>
          ))}
        </nav>
        <div className="tools">
        <div className="filter">
          <IconSearch aria-hidden />
          <input type="search" aria-label="Cari di daftar ini" placeholder="Cari di daftar" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
          <select aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {Object.entries(SORTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <select aria-label="Kelompokkan" value={group} onChange={(e) => setGroup(e.target.value as Group)}>
            {Object.entries(GROUPS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {backupError && <p className="error" role="status">Cadangan otomatis bermasalah. {backupError}</p>}
        {titles && shown.length === 0 && (
          <p className="empty">{inTab.length ? `Tidak ada judul yang cocok dengan “${filter.trim()}”.` : EMPTY[tab]}</p>
        )}
        {group !== 'none' && allSections.length > 0 && (
          <div className="chips" role="group" aria-label="Pilih kelompok">
            {[{ key: 'all', label: 'Semua', count: shown.length }, ...allSections.map((s) => ({ key: s.key, label: s.label, count: s.titles.length }))]
              .map((c) => (
                <button type="button" key={c.key} aria-pressed={active === c.key} onClick={() => choose(c.key)}>
                  {c.label} <span className="count">{c.count}</span>
                </button>
              ))}
          </div>
        )}
        {sections.map((section) => (
          <section key={section.key} className="section" aria-label={section.label || undefined}>
            {section.label && <h2>{section.label} <span className="count">{section.titles.length}</span></h2>}
            <ul className="wall">
              {section.titles.map((t) => (
                <Card key={t.id} t={t} onOpen={() => setOpen({ view: 'edit', title: t })} onQuick={(change) => quick(t, change)} />
              ))}
            </ul>
          </section>
        ))}
      </main>
      {open?.view === 'add' && <AddDialog status={tab} onSave={create}
        onClose={() => setOpen(null)} onSettings={() => setOpen({ view: 'settings' })} />}
      {open?.view === 'settings' && <SettingsDialog onClose={() => { setOpen(null); void load() }} />}
      {open?.view === 'edit' && (
        <Modal title="Ubah judul" onClose={() => setOpen(null)}>
          <TitleForm existing={open.title} onSave={(input) => update(open.title, input)} onDelete={() => remove(open.title)} />
        </Modal>
      )}
    </>
  )
}
