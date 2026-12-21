import { onBeforeUnmount, watch } from '@common/utils/vueTools'
import { isPlay, playMusicInfo } from '@renderer/store/player/state'
import { playProgress } from '@renderer/store/player/playProgress'
import { appSetting } from '@renderer/store/setting'
import musicSdk from '@renderer/utils/musicSdk'

interface PlaybackSession {
  songId: string
  played: number
  duration: number
  reported: boolean
  reportInFlight: boolean
  lastFailureAt: number
}

const REPORT_DEDUPE_INTERVAL = 5000
const REPORT_RETRY_INTERVAL = 30000
const UNKNOWN_DURATION_THRESHOLD = 30

let currentSession: PlaybackSession | null = null
let lastReported = { songId: '', at: 0 }

const canScrobble = (): boolean => {
  return !!(appSetting['common.wy_cookie'] && appSetting['common.wy_scrobble'])
}

const normalizeMusicInfo = (musicInfo: LX.Music.MusicInfo | LX.Download.ListItem | null | undefined): LX.Music.MusicInfo | null => {
  if (!musicInfo) return null
  return 'progress' in musicInfo ? musicInfo.metadata.musicInfo : musicInfo
}

const resolveWySongId = (musicInfo: LX.Music.MusicInfo | null | undefined): string | null => {
  if (!musicInfo) return null
  let resolved = musicInfo
  if (resolved.source != 'wy' && resolved.meta?.toggleMusicInfo?.source == 'wy') {
    resolved = resolved.meta.toggleMusicInfo
  }
  if (resolved.source != 'wy') return null

  const metaId = resolved.meta?.songId
  if (metaId != null && String(metaId).trim()) return String(metaId).trim()
  const id = String(resolved.id ?? '').replace(/^wy_/, '').trim()
  return id || null
}

const getCurrentSongId = (): string | null => {
  return resolveWySongId(normalizeMusicInfo(playMusicInfo.musicInfo))
}

const isPlaybackEligible = (played: number, duration: number): boolean => {
  if (!(played > 0)) return false
  if (duration > 0) return played >= duration * 0.5
  return played > UNKNOWN_DURATION_THRESHOLD
}

const createSession = (songId: string, duration = 0): PlaybackSession => ({
  songId,
  played: 0,
  duration,
  reported: false,
  reportInFlight: false,
  lastFailureAt: 0,
})

const reportScrobble = async(songId: string, durationSeconds: number) => {
  try {
    await musicSdk.wy.user.scrobble(songId, '0', durationSeconds)
    console.log('wy scrobble success:', songId)
  } catch (err) {
    console.warn('wy scrobble failed:', (err as Error)?.message ?? err)
    throw err
  }
}

const reportIfEligible = (session: PlaybackSession | null, played = session?.played ?? 0) => {
  if (!session || session.reported || session.reportInFlight || !canScrobble()) return
  if (!isPlaybackEligible(played, session.duration)) return

  const now = Date.now()
  if (lastReported.songId === session.songId && now - lastReported.at < REPORT_DEDUPE_INTERVAL) {
    session.reported = true
    return
  }
  if (session.lastFailureAt > 0 && now - session.lastFailureAt < REPORT_RETRY_INTERVAL) return

  const reportDuration = session.duration > 0
    ? Math.max(session.duration, played)
    : played
  const seconds = Math.min(Math.max(1, Math.floor(reportDuration)), 14400)
  session.reportInFlight = true
  void reportScrobble(session.songId, seconds).then(() => {
    session.reported = true
    lastReported = { songId: session.songId, at: Date.now() }
  }).catch(() => {
    session.lastFailureAt = Date.now()
  }).finally(() => {
    session.reportInFlight = false
  })
}

const finishSession = (session: PlaybackSession | null) => {
  if (!session) return
  reportIfEligible(session)
  if (currentSession === session) currentSession = null
}

export const updateWyScrobble = (musicInfoInput: LX.Music.MusicInfo | LX.Download.ListItem | null | undefined, played: number, duration: number) => {
  const musicInfo = normalizeMusicInfo(musicInfoInput)
  const songId = resolveWySongId(musicInfo)
  if (!songId) {
    finishSession(currentSession)
    return
  }

  if (!currentSession || currentSession.songId !== songId) {
    finishSession(currentSession)
    currentSession = createSession(songId, duration > 0 ? duration : 0)
  }

  if (played > currentSession.played) currentSession.played = played
  if (duration > 0) currentSession.duration = duration
  reportIfEligible(currentSession)
}

export const useWyScrobble = () => {
  let lastSongId = getCurrentSongId() ?? ''

  const stopTrackWatch = watch(() => playMusicInfo.musicInfo, () => {
    const songId = getCurrentSongId() ?? ''
    if (songId !== lastSongId) finishSession(currentSession)
    lastSongId = songId
  })

  const stopPlayWatch = watch(isPlay, (playing, wasPlaying) => {
    if (!playing && wasPlaying) {
      reportIfEligible(currentSession)
      return
    }
    if (playing && !wasPlaying && currentSession && playProgress.nowPlayTime < 2) {
      finishSession(currentSession)
    }
  })

  const handleUnload = () => {
    finishSession(currentSession)
  }
  window.addEventListener('beforeunload', handleUnload)

  onBeforeUnmount(() => {
    stopTrackWatch()
    stopPlayWatch()
    window.removeEventListener('beforeunload', handleUnload)
    finishSession(currentSession)
  })
}
