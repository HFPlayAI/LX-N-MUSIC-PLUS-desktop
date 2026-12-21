// 「合并优质源」扫描与生成（PC 版移植自 LX-N 安卓版）
//
// 规则：
//   1. 优质 = 在「优先播放的音质」档位取链成功（合法 http(s) URL）且耗时 < 阈值（500~3000ms，默认 1000ms）。
//      高于所选档位的音质一律不请求、不声明；每个平台只用自己平台的探测歌。
//   2. 按自定义源列表顺序逐个检查（当前源排第一），每个源只测「还没拿下」的平台，4 平台全拿下立即早停。
//   3. 把被选中的源整段内嵌，生成一个全新单文件 JS 并设为唯一音源；零原生改动。
import { setUserApi } from '@renderer/core/apiSource'
import {
  getUserApiScript,
  importUserApi,
  removeUserApi,
  getAppKvData,
  saveAppKvData,
  removeAppKvData as clearAppKvData,
} from '@renderer/utils/ipc'
import { userApi } from '@renderer/store'
import { appSetting } from '@renderer/store/setting'
import { DATA_KEYS } from '@common/constants'
import {
  buildMergedScript, MERGED_API_NAME, MERGE_PLATFORMS,
  type MergePlatform, type MergeRoute, type MergeScriptEntry,
} from './mergeScript'
import { prepareProbeSongs, type ProbePick } from './mergeProbeSongs'

export { MERGED_API_NAME, MERGE_PLATFORMS, type MergePlatform } from './mergeScript'

/** 音质阶梯（与 desktop 的 player.playQuality 4 档一致） */
export const QUALITY_LADDER = ['128k', '320k', 'flac', 'flac24bit'] as const
/** 达标耗时阈值可选档位 */
export const SPEED_LIMIT_OPTIONS = [500, 1000, 1500, 2000, 2500, 3000] as const
export const DEFAULT_SPEED_LIMIT = 1000
export const getSpeedLimit = (): number => {
  const v = appSetting['player.mergeSpeedLimit']
  return SPEED_LIMIT_OPTIONS.includes(v as typeof SPEED_LIMIT_OPTIONS[number]) ? v : DEFAULT_SPEED_LIMIT
}
const PROBE_TIMEOUT_MS = 6000
const INIT_TIMEOUT_MS = 8000
/** LX-N: 试听版阈值——音频时长低于该秒数视为试听片段，不算合格音源 */
const PREVIEW_DURATION_LIMIT_SEC = 60

export const PLATFORM_LABELS: Record<MergePlatform, string> = {
  wy: '网易云', tx: 'QQ音乐', kw: '酷我', kg: '酷狗',
}

export interface MergeProgress {
  text: string
  done: number
  total: number
}

export interface MergeOutcome {
  platform: MergePlatform
  apiId: string
  apiName: string
  quality: string
  ms: number
  kind: 'hit' | 'fallback' | 'none'
  note?: string
}

export interface MergeResult {
  quality: string
  speedLimit: number
  at: string
  /** 生成时间戳（用于「每 24 小时自动合并」判断） */
  mergedAt: number
  outcomes: MergeOutcome[]
  embedded: string[]
  mergedApiId: string
  originalApiId: string
  attempts: number
  scannedSources: number
  totalSources: number
  hitCount: number
  probeSongs: Array<{ platform: MergePlatform, songName: string, from: 'board' | 'local', detail: string }>
  legacy?: boolean
}

export interface MergeOptions {
  onProgress?: (p: MergeProgress) => void
  isCancelled?: () => boolean
}

interface ProbeApi {
  getMusicUrl: (info: Record<string, unknown>, quality: LX.Quality) => {
    promise: Promise<{ type: LX.Quality, url: string }>
    canceleFn: () => void
  }
}

const sleep = async(ms: number): Promise<void> => {
  await new Promise<void>(resolve => { setTimeout(resolve, ms) })
}

const withTimeout = async<T>(p: Promise<T>, ms: number, label: string): Promise<T> => new Promise<T>((resolve, reject) => {
  let settled = false
  const timer = setTimeout(() => {
    if (settled) return
    settled = true
    reject(new Error(`${label} timeout`))
  }, ms)
  p.then(val => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    resolve(val)
  }, err => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    reject(err)
  })
})

export class MergeCancelledError extends Error {
  constructor() {
    super('merge cancelled')
    this.name = 'MergeCancelledError'
  }
}

const getApis = (): Record<string, ProbeApi> => userApi.apis as unknown as Record<string, ProbeApi>

/** 切到指定自定义源并等它 init 完成（切源会销毁/重建唯一的沙箱窗口） */
const switchTo = async(id: string): Promise<boolean> => {
  // 清空：init 失败时 apis 不会重设，避免拿上一个源的 handler 误判本源
  userApi.apis = {}
  await setUserApi(id)
  // setUserApi 里会重建 apiInitPromise，稍等一拍再取，避免读到上一轮的 promise
  await sleep(60)
  const ok = await withTimeout(window.lx.apiInitPromise[0], INIT_TIMEOUT_MS, 'init').catch(() => false)
  // 再给异步注册 handler 的源一点余量
  await sleep(180)
  return ok
}

/**
 * LX-N: 用 HTML5 Audio 加载音频元数据拿到真实时长（秒）。
 * 只请求 metadata，不下载/播放整首；超时或跨域失败返回 null（保守放行，避免误杀正常源）。
 */
const probeAudioDuration = async(url: string, timeoutMs = 4000): Promise<number | null> => new Promise(resolve => {
  let settled = false
  const finish = (v: number | null) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    audio.removeAttribute('src')
    audio.load()
    resolve(v)
  }
  const audio = new Audio()
  const timer = setTimeout(() => { finish(null) }, timeoutMs)
  audio.preload = 'metadata'
  audio.onloadedmetadata = () => {
    const d = audio.duration
    finish(Number.isFinite(d) && d > 0 ? d : null)
  }
  audio.onerror = () => { finish(null) }
  try {
    audio.src = url
  } catch {
    finish(null)
  }
})

const probePlatform = async(platform: MergePlatform, quality: LX.Quality, song: ProbePick): Promise<{ ok: boolean, ms: number, error?: string }> => {
  const api = getApis()[platform]
  if (!api?.getMusicUrl) return { ok: false, ms: 0, error: '该源未声明此平台' }
  const start = Date.now()
  try {
    const result = await withTimeout(
      api.getMusicUrl(song.info, quality).promise,
      PROBE_TIMEOUT_MS,
      'musicUrl',
    )
    const url = result?.url
    const ms = Date.now() - start
    if (typeof url !== 'string' || !/^https?:/.test(url)) return { ok: false, ms, error: '返回的链接非法' }
    // LX-N: 排除 30 秒试听版——拿到真实音频时长，明显偏短的判为不合格
    const duration = await probeAudioDuration(url)
    if (duration != null && duration < PREVIEW_DURATION_LIMIT_SEC) {
      return { ok: false, ms, error: `试听版（仅 ${Math.round(duration)} 秒）` }
    }
    return { ok: true, ms }
  } catch (err) {
    return { ok: false, ms: Date.now() - start, error: err instanceof Error ? err.message : String(err) }
  }
}

const nameOf = (id: string) => userApi.list.find(a => a.id === id)?.name ?? id

const isRecord = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)

/** 兼容旧版本落盘结果：缺字段时补齐，无法识别的数据丢弃 */
export const normalizeMergeResult = (raw: unknown): MergeResult | null => {
  if (!isRecord(raw) || !Array.isArray(raw.outcomes)) return null
  const r = raw as Partial<MergeResult>
  const legacy = !Array.isArray(r.probeSongs) || typeof r.scannedSources !== 'number'
  const outcomes: MergeOutcome[] = r.outcomes!
    .filter(isRecord)
    .map(o => ({
      platform: (MERGE_PLATFORMS.includes(o.platform) ? o.platform : 'wy') as MergePlatform,
      apiId: String(o.apiId ?? ''),
      apiName: String(o.apiName ?? '未知音源'),
      quality: String(o.quality ?? '128k'),
      ms: Number(o.ms) || 0,
      kind: o.kind === 'hit' ? 'hit' : 'fallback',
      note: o.note,
    }))
  return {
    quality: String(r.quality ?? '128k'),
    speedLimit: Number(r.speedLimit) || DEFAULT_SPEED_LIMIT,
    at: String(r.at ?? ''),
    mergedAt: Number(r.mergedAt) || 0,
    outcomes,
    embedded: Array.isArray(r.embedded) ? r.embedded.map(String) : [],
    mergedApiId: String(r.mergedApiId ?? ''),
    originalApiId: String(r.originalApiId ?? ''),
    attempts: Number(r.attempts) || 0,
    scannedSources: Number(r.scannedSources) || 0,
    totalSources: Number(r.totalSources) || 0,
    hitCount: Number(r.hitCount) || outcomes.filter(o => o.kind === 'hit').length,
    probeSongs: Array.isArray(r.probeSongs)
      ? r.probeSongs.filter(isRecord).map(s => ({
        platform: (MERGE_PLATFORMS.includes(s.platform) ? s.platform : 'wy') as MergePlatform,
        songName: String(s.songName ?? '未知歌曲'),
        from: s.from === 'board' ? 'board' : 'local',
        detail: String(s.detail ?? ''),
      }))
      : [],
    legacy,
  }
}

export const loadMergeResult = async(): Promise<MergeResult | null> => {
  try {
    return normalizeMergeResult(await getAppKvData<unknown>(DATA_KEYS.mergeQualitySourceResult))
  } catch (err) {
    console.log('loadMergeResult failed:', err)
    return null
  }
}
export const saveMergeResult = async(result: MergeResult) => saveAppKvData(DATA_KEYS.mergeQualitySourceResult, { ...result, legacy: false })
/** 清除落盘的合并结果 */
export const clearMergeResult = async() => clearAppKvData(DATA_KEYS.mergeQualitySourceResult)

let merging = false

/** 是否正在执行合并（供音源自动更新模块避免并发） */
export const isMergingSources = () => merging

/**
 * 执行一次「合并优质源」。
 * 会临时把当前音源切到各候选源（可能打断正在播放的歌），结束后切到新生成的合并源；
 * 出错或取消时还原到合并前的源。
 */
export const runMergeSources = async(options: MergeOptions = {}): Promise<MergeResult> => {
  const { onProgress, isCancelled } = options
  merging = true
  const speedLimit = getSpeedLimit()
  const activeId = appSetting['common.apiSource'] || ''
  // 重复合并时，当前源就是上一次生成的合并源（稍后会被删除），还原目标应追溯到真正的原始源
  const isActiveMerged = userApi.list.find(a => a.id === activeId)?.name === MERGED_API_NAME
  const prevResult = isActiveMerged ? await loadMergeResult() : null
  const originalId = isActiveMerged && prevResult?.originalApiId && prevResult.originalApiId !== activeId
    ? prevResult.originalApiId
    : activeId
  const quality = (appSetting['player.playQuality'] || '128k') as LX.Quality
  const topIndex = QUALITY_LADDER.findIndex(q => q === quality)
  const ceiling = QUALITY_LADDER.slice(0, (topIndex < 0 ? QUALITY_LADDER.length - 1 : topIndex) + 1)

  const all = userApi.list.filter(a => /^user_api/.test(a.id) && a.name !== MERGED_API_NAME)
  if (!all.length) throw new Error('没有可用的自定义源，请先导入音源')

  // 当前正在用的源排第一，其余按列表顺序
  const current = all.find(a => a.id === originalId)
  const candidates = current ? [current, ...all.filter(a => a.id !== current.id)] : all
  const fallback = candidates[0]

  const winners: Partial<Record<MergePlatform, MergeOutcome>> = {}
  let attempts = 0
  let done = 0
  let scannedSources = 0
  const report = (text: string) => onProgress?.({ text, done, total: MERGE_PLATFORMS.length })

  try {
    report('正在从各平台内置歌单随机抽取探测歌曲…')
    const songs = await prepareProbeSongs()

    for (const api of candidates) {
      const pending = MERGE_PLATFORMS.filter(p => !winners[p])
      if (!pending.length) break
      if (isCancelled?.()) throw new MergeCancelledError()

      report(`切换并检查：${api.name}（待定 ${pending.length} 个平台）`)
      const inited = await switchTo(api.id)
      if (isCancelled?.()) throw new MergeCancelledError()
      scannedSources++
      if (!inited) {
        report(`✘ ${api.name} 初始化失败，跳过`)
        continue
      }

      for (const platform of pending) {
        if (isCancelled?.()) throw new MergeCancelledError()
        const r = await probePlatform(platform, quality, songs[platform])
        attempts++
        report(`${api.name} · ${PLATFORM_LABELS[platform]} ${quality} → ${r.ok ? `${r.ms}ms` : `失败（${r.error ?? '未知'}）`}`)
        if (r.ok && r.ms < speedLimit) {
          winners[platform] = {
            platform,
            apiId: api.id,
            apiName: api.name,
            quality,
            ms: r.ms,
            kind: 'hit',
          }
          done++
          report(`✔ ${PLATFORM_LABELS[platform]} 采用 ${api.name}（${r.ms}ms）`)
        }
      }
    }

    if (isCancelled?.()) throw new MergeCancelledError()

    // 没有源达标的平台回退到列表首个源，保证 4 个平台都有解析能力
    const outcomes: MergeOutcome[] = MERGE_PLATFORMS.map(platform => winners[platform] ?? {
      platform,
      apiId: fallback.id,
      apiName: fallback.name,
      quality,
      ms: 0,
      kind: 'fallback',
      note: '无源达标，回退',
    })

    // 去重：只内嵌真正被用到的源（通常 1~3 个）
    const usedIds: string[] = []
    for (const o of outcomes) if (!usedIds.includes(o.apiId)) usedIds.push(o.apiId)
    const indexOf = new Map(usedIds.map((id, i) => [id, i]))
    const entries: MergeScriptEntry[] = []
    for (const [i, id] of usedIds.entries()) {
      const script = await getUserApiScript(id)
      if (!script) throw new Error(`读取音源脚本失败：${nameOf(id)}`)
      entries.push({ index: i, name: nameOf(id), script })
    }

    const route: MergeRoute = {
      wy: indexOf.get(outcomes[0].apiId) ?? 0,
      tx: indexOf.get(outcomes[1].apiId) ?? 0,
      kw: indexOf.get(outcomes[2].apiId) ?? 0,
      kg: indexOf.get(outcomes[3].apiId) ?? 0,
    }
    const ceilings = {
      wy: [...ceiling], tx: [...ceiling], kw: [...ceiling], kg: [...ceiling],
    }
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const at = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    const script = buildMergedScript(entries, route, ceilings, { quality, at })

    report(`生成合并源（内嵌 ${entries.length} 个源）…`)
    const oldIds = userApi.list.filter(a => a.name === MERGED_API_NAME).map(a => a.id)
    if (oldIds.length) await removeUserApi(oldIds)
    const info = await importUserApi(script)
    // 更新渲染进程源列表
    userApi.list = info.apiList
    userApi.apis = {}
    await setUserApi(info.apiInfo.id)
    await sleep(60)
    await withTimeout(window.lx.apiInitPromise[0], INIT_TIMEOUT_MS, 'init').catch(() => false)

    const result: MergeResult = {
      quality,
      speedLimit,
      at,
      mergedAt: Date.now(),
      outcomes,
      embedded: usedIds.map(nameOf),
      mergedApiId: info.apiInfo.id,
      originalApiId: originalId,
      attempts,
      scannedSources,
      totalSources: candidates.length,
      hitCount: outcomes.filter(o => o.kind === 'hit').length,
      probeSongs: MERGE_PLATFORMS.map(platform => ({
        platform,
        songName: songs[platform].songName,
        from: songs[platform].from,
        detail: songs[platform].detail,
      })),
    }
    await saveMergeResult(result)
    report(`完成：检查 ${scannedSources}/${candidates.length} 个源，${result.hitCount}/4 个平台达标，共 ${attempts} 次探测`)
    return result
  } catch (err) {
    // 失败/取消都还原到合并前的音源
    try {
      if (originalId && originalId !== appSetting['common.apiSource']) await setUserApi(originalId)
    } catch { /* ignore */ }
    throw err
  } finally {
    merging = false
  }
}

/** 回到合并前的音源（合并源本身保留在列表里，可随时切回） */
export const restoreBeforeMerge = async() => {
  const result = await loadMergeResult()
  if (!result?.originalApiId) return false
  await setUserApi(result.originalApiId)
  return true
}
