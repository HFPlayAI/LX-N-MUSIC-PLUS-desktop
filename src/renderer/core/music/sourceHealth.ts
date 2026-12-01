// LX-N: 音源健康统计 + 链接探活（移植自安卓 A-lx-src/src/core/music/sourceHealth.ts）
// - Range 探活：XMLHttpRequest 在 HEADERS_RECEIVED 取状态码后立刻 abort，不下载响应体
// - 三态 ok / suspect / dead：403 / 网络错误 / 超时一律「存疑放行」，
//   只有明确返回网页/JSON/纯文本才判死链，避免防盗链链接被误杀。

import { getAppKvData, saveAppKvData } from '@renderer/utils/ipc'

const STORAGE_KEY = 'lx_source_health_v1'
const MAX_EVENTS = 40
const FAIL_THRESHOLD = 3
const BASE_COOLDOWN = 60 * 1000
const MAX_COOLDOWN = 30 * 60 * 1000

export interface SourceStat {
  key: string
  source: string
  apiSource: string
  attempts: number
  success: number
  avgMs: number
  lastOkAt: number
  lastFailAt: number
  lastError: string
  consecutiveFails: number
  cooldownUntil: number
}

export interface HealthEvent {
  at: number
  text: string
}

export type UrlProbeResult = 'ok' | 'suspect' | 'dead'

const stats = new Map<string, SourceStat>()
const events: HealthEvent[] = []
let initPromise: Promise<void> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

export const buildKey = (apiSource: string, source: string) => `${apiSource || 'builtin'}::${source}`

const scheduleSave = () => {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    saveAppKvData(STORAGE_KEY, [...stats.values()])
  }, 800)
}

export const initSourceHealth = async() => {
  if (initPromise) return initPromise
  initPromise = (async() => {
    try {
      const saved = await getAppKvData<SourceStat[]>(STORAGE_KEY)
      if (Array.isArray(saved)) {
        for (const s of saved) {
          if (!s || !s.key) continue
          // 重启后冷却清空，但成败统计保留
          stats.set(s.key, { ...s, cooldownUntil: 0 })
        }
      }
    } catch (err) {
      console.warn('[source health] load failed', err)
    }
  })()
  return initPromise
}

const ensure = (apiSource: string, source: string): SourceStat => {
  const key = buildKey(apiSource, source)
  let st = stats.get(key)
  if (!st) {
    st = {
      key, source, apiSource,
      attempts: 0, success: 0, avgMs: 0,
      lastOkAt: 0, lastFailAt: 0, lastError: '',
      consecutiveFails: 0, cooldownUntil: 0,
    }
    stats.set(key, st)
  }
  return st
}

export const pushEvent = (text: string) => {
  events.unshift({ at: Date.now(), text })
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS
}
export const getEvents = () => events.slice()

export const recordSuccess = (apiSource: string, source: string, ms: number) => {
  const st = ensure(apiSource, source)
  st.attempts++
  st.success++
  st.avgMs = st.avgMs ? Math.round(st.avgMs * 0.7 + ms * 0.3) : ms
  st.lastOkAt = Date.now()
  st.consecutiveFails = 0
  st.cooldownUntil = 0
  scheduleSave()
}

export const recordFail = (apiSource: string, source: string, ms: number, err: unknown) => {
  const st = ensure(apiSource, source)
  st.attempts++
  st.lastFailAt = Date.now()
  st.lastError = String((err as any)?.message ?? err ?? '').slice(0, 120)
  st.consecutiveFails++
  if (st.consecutiveFails >= FAIL_THRESHOLD) {
    const level = st.consecutiveFails - FAIL_THRESHOLD
    st.cooldownUntil = Date.now() + Math.min(BASE_COOLDOWN * Math.pow(2, level), MAX_COOLDOWN)
  }
  scheduleSave()
}

export const isCoolingDown = (apiSource: string, source: string) => {
  const st = stats.get(buildKey(apiSource, source))
  return !!st && st.cooldownUntil > Date.now()
}

export const getCooldownLeft = (apiSource: string, source: string) => {
  const st = stats.get(buildKey(apiSource, source))
  return st ? Math.max(0, st.cooldownUntil - Date.now()) : 0
}

export const healthScore = (apiSource: string, source: string) => {
  const st = stats.get(buildKey(apiSource, source))
  if (!st || !st.attempts) return 0.5
  const rate = st.success / st.attempts
  const speed = st.avgMs ? Math.min(1, 1500 / Math.max(st.avgMs, 1)) : 0.5
  return rate * 0.75 + speed * 0.25
}

export const getStats = () => [...stats.values()].sort((a, b) => b.attempts - a.attempts)

export const clearStats = async() => {
  stats.clear()
  events.length = 0
  saveAppKvData(STORAGE_KEY, [])
}

/** Range 探活：只取响应头，绝不下载响应体 */
export const probeAudioUrl = (url: string, timeout = 4000): Promise<UrlProbeResult> => new Promise(resolve => {
  if (!/^https?:/i.test(url)) {
    resolve('suspect')
    return
  }
  let settled = false
  let timer: ReturnType<typeof setTimeout>
  const finish = (result: UrlProbeResult) => {
    if (settled) return
    settled = true
    clearTimeout(timer)
    try { xhr.abort() } catch { /* ignore */ }
    resolve(result)
  }
  const xhr = new XMLHttpRequest()
  timer = setTimeout(() => finish('suspect'), timeout)
  xhr.onreadystatechange = () => {
    if (xhr.readyState < 2) return
    let status = 0
    let ct = ''
    try {
      status = xhr.status
      ct = (xhr.getResponseHeader('content-type') || '').toLowerCase()
    } catch { /* ignore */ }
    if (!status) return
    if (/html|json|text\/plain/.test(ct)) {
      finish('dead')
      return
    }
    finish(status === 200 || status === 206 ? 'ok' : 'suspect')
  }
  xhr.onerror = () => finish('suspect')
  xhr.ontimeout = () => finish('suspect')
  try {
    xhr.open('GET', url, true)
    xhr.setRequestHeader('Range', 'bytes=0-2047')
    xhr.send()
  } catch {
    finish('suspect')
  }
})
