import { normalizeArtistName } from './artistName'
import { CHART_SOURCE_NAMES, DEEZER_ALBUM_PREFIX, DEEZER_WORLDWIDE_ID, getChartBoards } from './chartSources'
import { getArtistPicture, getSimilarArtists } from './discovery'
import { getSoundcloudCuratedPlaylists, secondaryGetJson } from './secondarySources'

// The home page (the same file in the desktop and the mobile app): the sections of every source mixed (the
// first ones of each source in turns), and the artists for the user (similar to the ones they listen to).

/** the page that opens a card: a playlist (its source: NetEase / SoundCloud), a chart (Spotify / Deezer), an album */
export type HomeOpen = 'songlist' | 'chart' | 'album'

export interface HomePlaylist {
  id: string
  name: string
  img: string | null
  source: string
  /** the name of the source shown on the card */
  sourceName: string
  open: HomeOpen
}

export interface HomeAlbum {
  id: string
  name: string
  artist: string
  img: string | null
  source: string
  sourceName: string
  open: HomeOpen
}

export interface HomeArtist {
  name: string
  img: string | null
  source: string
}

const DEEZER_API = 'https://api.deezer.com'

// the songs of the worldwide chart of Deezer (its "/chart/0" answers are the ones of the country of the user):
// its albums and artists for the home page
interface DeezerChartTrack {
  album?: { id: number, title: string, cover_xl?: string | null }
  artist?: { id: number, name: string, picture_xl?: string | null }
}
let worldwideTask: Promise<DeezerChartTrack[]> | null = null
const getWorldwideTracks = async() => {
  worldwideTask ??= secondaryGetJson<{ data?: DeezerChartTrack[] }>(`${DEEZER_API}/playlist/${DEEZER_WORLDWIDE_ID}/tracks?limit=100`).then(data => data.data ?? []).catch(err => {
    worldwideTask = null
    throw err
  })
  return worldwideTask
}

// the items of each list in turns, the same key once
export const interleave = <T>(lists: T[][], key: (item: T) => string, limit: number): T[] => {
  const result: T[] = []
  const keys = new Set<string>()
  const longest = Math.max(0, ...lists.map(list => list.length))
  for (let i = 0; i < longest && result.length < limit; i++) {
    for (const list of lists) {
      const item = list[i]
      if (!item) continue
      const itemKey = key(item)
      if (keys.has(itemKey)) continue
      keys.add(itemKey)
      result.push(item)
      if (result.length >= limit) break
    }
  }
  return result
}

const settle = async<T>(task: Promise<T[]>): Promise<T[]> => task.catch((err: unknown) => {
  console.log(err)
  return []
})

/**
 * The playlists of NetEase (given), Deezer (its worldwide / country charts), SoundCloud (made by it) and Spotify (its charts)
 */
// LX-N: 只保留国内四平台，移除 Deezer/SoundCloud/Spotify 等境外源（请求超时导致首页卡顿）
export const getMixedPlaylists = async(netease: HomePlaylist[], limit = 18): Promise<HomePlaylist[]> => {
  return netease.slice(0, limit)
}

/**
 * The new albums of NetEase (given) and the albums of the worldwide chart of Deezer (their songs found on the main sources)
 */
// LX-N: 只用网易云数据，不请求 Deezer 全球榜
export const getMixedAlbums = async(netease: HomeAlbum[], limit = 18): Promise<HomeAlbum[]> => {
  return netease.slice(0, limit)
}

/**
 * The popular artists of NetEase (given) and of the worldwide chart of Deezer
 */
// LX-N: 只用网易云数据，不请求 Deezer 全球榜
export const getMixedArtists = async(netease: HomeArtist[], limit = 16): Promise<HomeArtist[]> => {
  return netease.slice(0, limit)
}

/**
 * Artists for the user: the ones similar to artists they listen to (Last.fm, else Deezer), the ones similar to several
 * of them first, without the ones they already listen to. A different pick every time: the artists it starts from
 * are drawn among the ones the user listens to (the first ones more likely), the order has some chance in it
 * @param topArtists the artists the user listens to the most, the first ones first
 */
export const getArtistsForYou = async(topArtists: string[], limit = 14, seedCount = 4): Promise<{ seeds: string[], list: HomeArtist[] }> => {
  // LX-N: 移除 Last.fm/Deezer 相似歌手（墙外超时十几秒），改为空结果避免卡顿
  // 首页"为你推荐的歌手"由网易云热门歌手数据覆盖
  return { seeds: topArtists.slice(0, seedCount), list: [] }
}
