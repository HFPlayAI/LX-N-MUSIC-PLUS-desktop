import leaderboard from './leaderboard'
import { apis } from '../api-source'
import getLyric from './lyric'
import getMusicInfo from './musicInfo'
import musicSearch from './musicSearch'
import songList from './songList'
import hotSearch from './hotSearch'
import comment from './comment'
import singer from './singer'
import artist from './artist'
import home from './home'
import * as apiCookie from './api-cookie'
import user from './user'
import dailyRec from './dailyRec'
import { appSetting } from '@renderer/store/setting'
// import tipSearch from './tipSearch'

const wy = {
  singer,
  // LX-N: 网易云歌手详情/相似歌手 API
  artist,
  home,
  // tipSearch,
  leaderboard,
  musicSearch,
  songList,
  hotSearch,
  comment,
  // LX-N: 网易云账号与用户数据
  user,
  dailyRec,
  cookie: apiCookie,
  getMusicUrl(songInfo, type) {
    // LX-N: 网易云云盘上传歌曲（歌单返回带 pc 字段）只有用户 Cookie 能取到链接
    const hasCookie = !!appSetting['common.wy_cookie']
    if (songInfo.isCloudSong) {
      if (!hasCookie) {
        return {
          promise: Promise.reject(new Error('该歌曲为网易云云盘上传歌曲，请登录网易云账号后播放')),
          cancelHttp: () => {},
        }
      }
      return apiCookie.getMusicUrl(songInfo, type)
    }
    // 非云盘歌曲优先用音源，失败时回退 Cookie（兼容历史无标记云盘歌曲）
    const requestObj = { cancelHttp: () => {}, promise: Promise.resolve() }
    const fallbackToCookie = err => {
      if (!hasCookie) return Promise.reject(err)
      const fallback = apiCookie.getMusicUrl(songInfo, type)
      requestObj.cancelHttp = fallback.cancelHttp || (() => {})
      return fallback.promise
    }
    try {
      const sourceReq = apis('wy').getMusicUrl(songInfo, type)
      requestObj.cancelHttp = sourceReq.cancelHttp || (() => {})
      requestObj.promise = Promise.resolve(sourceReq.promise).catch(fallbackToCookie)
    } catch (err) {
      requestObj.promise = fallbackToCookie(err)
    }
    return requestObj
  },
  getLyric(songInfo) {
    return getLyric(songInfo.songmid)
  },
  getPic(songInfo) {
    const requestObj = getMusicInfo(songInfo.songmid)
    return requestObj.promise.then(info => info.al.picUrl)
  },
  getMusicDetailPageUrl(songInfo) {
    return `https://music.163.com/#/song?id=${songInfo.songmid}`
  },
}

export default wy
