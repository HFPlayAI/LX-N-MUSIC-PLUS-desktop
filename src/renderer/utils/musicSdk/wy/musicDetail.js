import { httpFetch } from '../../request'
import { weapi } from './utils/crypto'
import { formatPlayTime, sizeFormate } from '../../index'
// https://github.com/Binaryify/NeteaseCloudMusicApi/blob/master/module/song_detail.js

export default {
  getSinger(singers) {
    let arr = []
    singers?.forEach(singer => {
      arr.push(singer.name)
    })
    return arr.join('、')
  },
  filterList({ songs, privileges }) {
    // LX-N: 兼容空 privileges（每日推荐等接口的 privileges 为空数组）——
    // 原实现 privileges[index].id 在空数组时抛 TypeError，且 !privilege return 丢歌。
    // 改为优先从歌曲自带音质（h/sq/hr/m/l）构建，privileges 仅作补充。
    const list = []
    const privs = Array.isArray(privileges) ? privileges : []
    songs.forEach((item) => {
      const types = []
      const _types = {}
      let size
      if (item.hr) {
        size = sizeFormate(item.hr.size)
        types.push({ type: 'flac24bit', size })
        _types.flac24bit = { size }
      }
      if (item.sq) {
        size = sizeFormate(item.sq.size)
        types.push({ type: 'flac', size })
        _types.flac = { size }
      }
      const privilege = privs.find(p => p && p.id === item.id)
      if (privilege?.maxBrLevel == 'hires' && !_types.flac24bit) {
        size = item.hr ? sizeFormate(item.hr.size) : null
        types.push({ type: 'flac24bit', size })
        _types.flac24bit = { size }
      }
      if (item.h) {
        size = sizeFormate(item.h.size)
        types.push({ type: '320k', size })
        _types['320k'] = { size }
      } else if (privilege?.maxbr === 320000) {
        size = item.h ? sizeFormate(item.h.size) : null
        types.push({ type: '320k', size })
        _types['320k'] = { size }
      }
      if (!_types['128k']) {
        const l = item.m || item.l
        if (l) {
          size = sizeFormate(l.size)
          types.push({ type: '128k', size })
          _types['128k'] = { size }
        }
      }
      types.reverse()

      if (item.pc) {
        list.push({
          singer: item.pc.ar ?? '',
          name: item.pc.sn ?? '',
          albumName: item.pc.alb ?? '',
          albumId: item.al?.id,
          source: 'wy',
          interval: formatPlayTime(item.dt / 1000),
          songmid: item.id,
          img: item.al?.picUrl ?? '',
          lrc: null,
          otherSource: null,
          types,
          _types,
          typeUrl: {},
          isCloudSong: true,
        })
      } else {
        list.push({
          singer: this.getSinger(item.ar),
          name: item.name ?? '',
          albumName: item.al?.name,
          albumId: item.al?.id,
          source: 'wy',
          interval: formatPlayTime(item.dt / 1000),
          songmid: item.id,
          img: item.al?.picUrl,
          lrc: null,
          otherSource: null,
          types,
          _types,
          typeUrl: {},
        })
      }
    })
    return list
  },
  async getList(ids = [], retryNum = 0) {
    if (retryNum > 2) return Promise.reject(new Error('try max num'))

    const requestObj = httpFetch('https://music.163.com/weapi/v3/song/detail', {
      method: 'post',
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/60.0.3112.90 Safari/537.36',
        origin: 'https://music.163.com',
      },
      form: weapi({
        c: '[' + ids.map(id => ('{"id":' + id + '}')).join(',') + ']',
        ids: '[' + ids.join(',') + ']',
      }),
    })
    const { body, statusCode } = await requestObj.promise
    if (statusCode != 200 || body.code !== 200) throw new Error('获取歌曲详情失败')
    // console.log(body)
    return { source: 'wy', list: this.filterList(body) }
  },
}
