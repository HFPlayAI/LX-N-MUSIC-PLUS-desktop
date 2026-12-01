// LX-N: 本地音乐（对标网易云桌面版本地音乐页面）
// 扫描用户勾选的目录，读取音频文件元数据，按 歌手/专辑/文件夹 分组展示

import { reactive, computed, toRaw, ref } from '@common/utils/vueTools'
import { readAudioFiles, basename, dirname, getFileStats } from '@common/utils/nodejs'
import { createLocalMusicInfo } from '@renderer/utils/music'
import { trashFile } from '@renderer/utils/ipc'
import { rendererInvoke, rendererSend } from '@common/rendererIpc'
import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'

const DIRS_KEY = 'localMusicDirs'
const SONGS_KEY = 'localMusicSongs'

export interface LocalDir {
  path: string
  name: string
  enabled: boolean
}

export interface LocalMusicState {
  dirs: LocalDir[]
  songs: LX.Music.MusicInfoLocal[]
  scanning: boolean
  loaded: boolean
}

export const localMusicState = reactive<LocalMusicState>({
  dirs: [],
  songs: [],
  scanning: false,
  loaded: false,
})

// LX-N: 双击音频文件打开后需要定位到的歌曲 id（页面 watch 它滚动到对应行）
export const locateSongId = ref<string | null>(null)

/** 默认目录（Windows 常见音乐目录） */
const defaultDirs = (): LocalDir[] => [
  { path: '', name: '我的音乐', enabled: false },
  { path: '', name: '下载', enabled: false },
]

/** 读取配置与歌曲缓存 */
export const initLocalMusic = async() => {
  if (localMusicState.loaded) { return }
  const dirs = await rendererInvoke<string, LocalDir[] | null>(WIN_MAIN_RENDERER_EVENT_NAME.get_data, DIRS_KEY).catch(() => null)
  const songs = await rendererInvoke<string, LX.Music.MusicInfoLocal[] | null>(WIN_MAIN_RENDERER_EVENT_NAME.get_data, SONGS_KEY).catch(() => null)
  localMusicState.dirs = Array.isArray(dirs) && dirs.length ? dirs : defaultDirs()
  localMusicState.songs = Array.isArray(songs) ? songs : []
  localMusicState.loaded = true
}

// LX-N: IPC 结构化克隆不能传 Vue Proxy，必须 toRaw 转原始对象，否则抛 DataCloneError 导致扫描中断
const persistDirs = () => {
  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.save_data, { path: DIRS_KEY, data: JSON.parse(JSON.stringify(toRaw(localMusicState.dirs))) })
}
const persistSongs = () => {
  rendererSend(WIN_MAIN_RENDERER_EVENT_NAME.save_data, { path: SONGS_KEY, data: JSON.parse(JSON.stringify(toRaw(localMusicState.songs))) })
}

/** 格式化文件大小 */
export const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

// LX-N: 共享扫描 promise：正在扫描时复用，不再静默 return（之前导致确认后无数据无进度）
let scanningPromise: Promise<void> | null = null

/** 扫描所有勾选目录，重建歌曲列表（onProgress 报告已处理数/总数） */
export const scanLocalMusic = async(onProgress?: (done: number, total: number) => void): Promise<void> => {
  if (scanningPromise) {
    // 已有扫描在跑：复用它，并把进度回调挂上去
    if (onProgress) onProgressListeners.add(onProgress)
    return scanningPromise
  }
  if (onProgress) onProgressListeners.add(onProgress)
  scanningPromise = doScan()
  try {
    await scanningPromise
  } finally {
    scanningPromise = null
    onProgressListeners.clear()
  }
}

const onProgressListeners = new Set<(done: number, total: number) => void>()

const emitProgress = (done: number, total: number) => {
  onProgressListeners.forEach(fn => fn(done, total))
}

const doScan = async(): Promise<void> => {
  localMusicState.scanning = true
  try {
    // 阶段1：读取目录文件列表（进度 total 未知，报 0/0）
    const paths = localMusicState.dirs.filter(d => d.enabled && d.path).map(d => d.path)
    emitProgress(0, 0)
    const files = (await Promise.all(paths.map(p => readAudioFiles(p)))).flat()
    const unique = Array.from(new Set(files))
    const total = unique.length
    const songs: LX.Music.MusicInfoLocal[] = []
    // 阶段2：逐个解析元数据并报告进度
    for (let i = 0; i < unique.length; i++) {
      const info = await createLocalMusicInfo(unique[i])
      if (info) {
        const stats = await getFileStats(unique[i]).catch(() => null)
        const size = stats?.size ?? 0
        ;(info.meta as any).size = formatFileSize(size)
        ;(info.meta as any).sizeBytes = size
        songs.push(info)
      }
      emitProgress(i + 1, total)
    }
    // 显式替换数组引用，确保 computed/视图刷新
    localMusicState.songs = [...songs]
    persistSongs()
    emitProgress(total, total)
  } finally {
    localMusicState.scanning = false
  }
}

/** 更新目录配置并重新扫描 */
export const setLocalDirs = async(dirs: LocalDir[], onProgress?: (done: number, total: number) => void) => {
  localMusicState.dirs = dirs
  persistDirs()
  await scanLocalMusic(onProgress)
}

// ===== 分组（无歌手名/专辑名归入「其他」） =====
export interface MusicGroup {
  name: string
  cover: string
  songs: LX.Music.MusicInfoLocal[]
}

const OTHER = '其他'

const groupBy = (songs: LX.Music.MusicInfoLocal[], keyOf: (s: LX.Music.MusicInfoLocal) => string): MusicGroup[] => {
  const map = new Map<string, LX.Music.MusicInfoLocal[]>()
  for (const song of songs) {
    const raw = keyOf(song)
    const key = raw && raw.trim() ? raw.trim() : OTHER
    if (!map.has(key)) { map.set(key, []) }
    map.get(key)!.push(song)
  }
  const groups: MusicGroup[] = []
  map.forEach((list, name) => {
    groups.push({ name, cover: name === OTHER ? '' : (list[0]?.meta?.picUrl ?? ''), songs: list })
  })
  // 「其他」排最后
  groups.sort((a, b) => a.name === OTHER ? 1 : b.name === OTHER ? -1 : a.name.localeCompare(b.name, 'zh-CN'))
  return groups
}

export const artistGroups = computed(() => groupBy(localMusicState.songs, s => s.singer))
export const albumGroups = computed(() => groupBy(localMusicState.songs, s => s.meta.albumName))

export const folderGroups = computed<MusicGroup[]>(() => {
  const songsByFolder = new Map<string, LX.Music.MusicInfoLocal[]>()
  for (const song of localMusicState.songs) {
    const folder = dirname(song.meta.filePath)
    if (!songsByFolder.has(folder)) { songsByFolder.set(folder, []) }
    songsByFolder.get(folder)!.push(song)
  }
  const groups: MusicGroup[] = []
  songsByFolder.forEach((list, path) => {
    groups.push({ name: basename(path) ?? path, cover: '', songs: list })
  })
  return groups
})

/** 从列表移除（不删除磁盘文件） */
export const removeFromList = (ids: string[]) => {
  const set = new Set(ids)
  localMusicState.songs = localMusicState.songs.filter(s => !set.has(s.id))
  persistSongs()
}

/** 从磁盘删除并移出列表 */
export const removeFromDisk = async(ids: string[]) => {
  const set = new Set(ids)
  const targets = localMusicState.songs.filter(s => set.has(s.id))
  for (const song of targets) {
    // LX-N: 移到回收站（可恢复），失败时保留在列表
    const ok = await trashFile(song.meta.filePath)
    if (!ok) {
      console.error('移到回收站失败', song.meta.filePath)
      return
    }
  }
  removeFromList(ids)
}

/** 播放本地歌曲列表（作为临时播放列表） */
export const playLocalSongs = async(songs: LX.Music.MusicInfoLocal[], startIndex = 0) => {
  const { addTempPlayList } = await import('@renderer/store/player/action')
  const { clearTempPlayeList } = await import('@renderer/store/player/action')
  const { playNext } = await import('@renderer/core/player/action')
  clearTempPlayeList()
  const ordered = [...songs.slice(startIndex), ...songs.slice(0, startIndex)]
  addTempPlayList(ordered.map(musicInfo => ({ musicInfo, listId: null })))
  // 若已有一首歌在播，addTempPlayList 不会自动切歌，这里手动切到第一首
  void playNext()
}

/** LX-N: 双击音频文件打开：读取元数据加入本地列表并自动播放 */
export const openAudioFiles = async(filePaths: string[]) => {
  if (!filePaths?.length) { return }
  await initLocalMusic()
  const validPaths = filePaths.filter(p => typeof p === 'string' && p)
  if (!validPaths.length) { return }

  const infos = (await Promise.all(validPaths.map(p => createLocalMusicInfo(p)))).filter(Boolean) as LX.Music.MusicInfoLocal[]
  if (!infos.length) { return }

  // LX-N: 新歌置顶到列表第一位；已存在的歌定位到其所在行
  const existingIds = new Set(localMusicState.songs.map(s => s.id))
  const newSongs = infos.filter(s => !existingIds.has(s.id))
  if (newSongs.length) {
    localMusicState.songs = [...newSongs, ...localMusicState.songs]
    persistSongs()
  }
  // 要定位/播放的歌：有新歌取第一首新歌，否则取双击的第一首（已存在）
  const startSong = (newSongs.length ? newSongs : infos)[0]
  const allSongs = [...localMusicState.songs]
  const startIndex = allSongs.findIndex(s => s.id === startSong.id)
  // 通知页面滚动定位到该行（先清空再设，确保重复双击同一首也能触发）
  locateSongId.value = null
  locateSongId.value = startSong.id
  await playLocalSongs(allSongs, startIndex < 0 ? 0 : startIndex)
}
