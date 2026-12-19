import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '../shared/types'

const api: Api = {
  list: () => ipcRenderer.invoke('list'),
  create: (input) => ipcRenderer.invoke('create', input),
  update: (id, input) => ipcRenderer.invoke('update', id, input),
  remove: (id) => ipcRenderer.invoke('remove', id),
  search: (query) => ipcRenderer.invoke('search', query),
  pickCover: () => ipcRenderer.invoke('pickCover'),
  getSettings: () => ipcRenderer.invoke('getSettings'),
  saveKey: (key) => ipcRenderer.invoke('saveKey', key),
  clearKey: () => ipcRenderer.invoke('clearKey'),
  openDataDir: () => ipcRenderer.invoke('openDataDir'),
  moveDataDir: () => ipcRenderer.invoke('moveDataDir'),
  openTmdb: () => ipcRenderer.invoke('openTmdb'),
  pickBackupDir: () => ipcRenderer.invoke('pickBackupDir'),
  backupNow: () => ipcRenderer.invoke('backupNow'),
  stopBackup: () => ipcRenderer.invoke('stopBackup'),
  onChanged: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('changed', listener)
    return () => ipcRenderer.off('changed', listener)
  }
}
contextBridge.exposeInMainWorld('api', api)
