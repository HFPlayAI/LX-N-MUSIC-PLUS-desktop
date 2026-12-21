import { WIN_MAIN_RENDERER_EVENT_NAME } from '@common/ipcNames'
import { mainHandle } from '@common/mainIpc'
import { request } from '@common/utils/request'
import { Agent } from 'undici'
import * as tls from 'node:tls'

interface FetchParams {
  url: string
  headers?: Record<string, string>
  timeout?: number
}

interface FetchResult {
  statusCode: number
  body: string
}

interface DownloadResult {
  statusCode: number
  bytes: Uint8Array
}

export default () => {
  // 音源仓库请求直连 GitHub 等站点时，Node 内置 CA 库可能缺少系统根证书，
  // 导致 UNABLE_TO_VERIFY_LEAF_SIGNATURE。使用携带系统 CA 的专用 Agent 修复。
  let sourceRepoAgent: Agent | undefined
  const getSourceRepoAgent = () => {
    if (sourceRepoAgent) return sourceRepoAgent
    try {
      const systemCa = (tls as unknown as {
        getCACertificates?: (type: string) => Buffer[]
      }).getCACertificates?.('system')
      sourceRepoAgent = new Agent({
        connect: systemCa?.length ? { ca: systemCa } : {},
      })
    } catch {
      sourceRepoAgent = new Agent()
    }
    return sourceRepoAgent
  }

  mainHandle<FetchParams, FetchResult>(WIN_MAIN_RENDERER_EVENT_NAME.source_repo_fetch, async({ params }) => {
    const res = await request<unknown>(params.url, {
      headers: params.headers,
      timeout: params.timeout ?? 15000,
      maxRedirect: 5,
      dispatcher: getSourceRepoAgent(),
    })
    let body: string
    if (typeof res.body === 'string') body = res.body
    else {
      try {
        body = JSON.stringify(res.body ?? '')
      } catch {
        body = ''
      }
    }
    return {
      statusCode: res.statusCode ?? 0,
      body,
    }
  })

  mainHandle<FetchParams, DownloadResult>(WIN_MAIN_RENDERER_EVENT_NAME.source_repo_download, async({ params, event }) => {
    const res = await request<AsyncIterable<Uint8Array>>(params.url, {
      headers: params.headers,
      timeout: params.timeout ?? 60000,
      maxRedirect: 5,
      needBody: true,
      dispatcher: getSourceRepoAgent(),
    })
    const statusCode = res.statusCode ?? 0
    if (statusCode < 200 || statusCode >= 300) {
      try {
        (res.body as unknown as { destroy?: () => void })?.destroy?.()
      } catch {}
      return { statusCode, bytes: new Uint8Array(0) }
    }
    const total = Number(res.headers['content-length'] ?? 0) || 0
    const chunks: Buffer[] = []
    let received = 0
    let lastSent = 0
    for await (const chunk of res.body) {
      const buf = Buffer.from(chunk)
      chunks.push(buf)
      received += buf.length
      const now = Date.now()
      if (now - lastSent >= 250) {
        lastSent = now
        event.sender.send(WIN_MAIN_RENDERER_EVENT_NAME.source_repo_download_progress, { received, total })
      }
    }
    event.sender.send(WIN_MAIN_RENDERER_EVENT_NAME.source_repo_download_progress, { received, total: total || received })
    return { statusCode, bytes: Buffer.concat(chunks) }
  })
}
