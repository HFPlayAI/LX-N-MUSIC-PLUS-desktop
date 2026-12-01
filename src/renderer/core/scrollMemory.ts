// 路由滚动位置记忆：解决"跳转返回后丢失滚动位置"的问题
// 页面切换时组件被销毁重建（无 keep-alive），且滚动容器是各页面自己的 div（非 window），
// vue-router 的 scrollBehavior 管不到，所以这里用全局捕获 + 按路由记忆的方案。

import { nextTick } from '@common/utils/vueTools'
import router from '@renderer/router'

interface ScrollRecord {
  top: number
  // 从 view-container 到滚动容器的稳定路径（用 class token + nth-child），页面重建后仍可定位
  path: string
}

const memory = new Map<string, ScrollRecord>()
let currentPath = ''

/** 生成从 .view-container 到目标滚动容器的稳定 CSS 路径 */
const getContainerPath = (el: HTMLElement): string | null => {
  const segments: string[] = []
  let node: HTMLElement | null = el
  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement
    // 到达应用视图根：路径起点
    if (parent?.classList.contains('view-container')) {
      segments.unshift(buildSelector(node))
      return '.view-container > ' + segments.join(' > ')
    }
    // 只向下走有限层级，避免路径过长
    if (segments.length > 8) return null
    segments.unshift(buildSelector(node))
    node = parent
  }
  return null
}

/** 单个节点的选择器：优先用 class（排除通用名），否则用 nth-child */
const buildSelector = (el: HTMLElement): string => {
  const classes = Array.from(el.classList).filter(c => !['scroll', 'my-list', 'active', 'clicked', 'selected'].includes(c))
  if (classes.length) {
    // 用第一个稳定 class（CSS modules 的 hash class 在同一组件重建后保持一致）
    return '.' + CSS.escape(classes[0])
  }
  if (el.classList.contains('scroll')) {
    // 纯 scroll 容器：用它在父级中的 nth-child 定位
    const parent = el.parentElement
    if (parent) {
      const siblings = Array.from(parent.children).filter(c => c.classList.contains('scroll'))
      const idx = siblings.indexOf(el)
      if (idx >= 0) return `.scroll:nth-of-type(${idx + 1})`
    }
    return '.scroll'
  }
  const parent = el.parentElement
  if (parent) {
    const idx = Array.from(parent.children).indexOf(el) + 1
    return `:nth-child(${idx})`
  }
  return el.tagName.toLowerCase()
}

/** 捕获阶段监听所有滚动容器的滚动事件，记录当前路由下最后滚动的容器位置 */
const onScroll = (event: Event) => {
  const el = event.target as HTMLElement | null
  if (!el || el === document.body) return
  if (el.scrollHeight <= el.clientHeight) return
  if (!currentPath) return
  const path = getContainerPath(el)
  if (!path) return
  memory.set(currentPath, { top: el.scrollTop, path })
}
document.addEventListener('scroll', onScroll, true)

/** 恢复某个路由的滚动位置，多次尝试以等待数据异步加载、列表高度确定 */
const restore = (record: ScrollRecord, attempt = 0) => {
  let container: HTMLElement | null = null
  try {
    container = document.querySelector<HTMLElement>(record.path)
  } catch { /* 选择器失效时忽略 */ }
  if (container && container.scrollHeight > container.clientHeight) {
    container.scrollTop = record.top
    // 内容高度可能稍后才确定，短时间内校正一次
    if (attempt < 2) setTimeout(() => {
      const again = document.querySelector<HTMLElement>(record.path)
      if (again && Math.abs(again.scrollTop - record.top) > 2) again.scrollTop = record.top
    }, 150 * (attempt + 1))
    return
  }
  if (attempt < 15) setTimeout(() => restore(record, attempt + 1), 60)
}

router.afterEach(to => {
  currentPath = to.fullPath
  const record = memory.get(to.fullPath)
  if (!record) return
  void nextTick(() => setTimeout(() => restore(record), 0))
})

export {}
