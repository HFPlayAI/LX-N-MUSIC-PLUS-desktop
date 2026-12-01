import { ref } from '@common/utils/vueTools'

// 播放音柱的动画相位：用 JS 定时器驱动，不依赖 CSS animation
export const barPhase = ref(0)

// 常驻定时器：模块加载后即开始推进相位。
// 只有 playing 的列表项（v-if 分支内）才会读取 barPhase，重渲染范围仅限当前播放行，开销极小。
// 不用引用计数——列表里大量非播放项挂载时若调用 release 会误停定时器，导致相位静止。
let timer: ReturnType<typeof setInterval> | null = null
export const acquireBarTimer = () => {
  if (timer) return
  timer = setInterval(() => { barPhase.value = Date.now() }, 60)
}
// 保留接口以兼容调用方，但常驻定时器不停止
export const releaseBarTimer = () => { /* no-op: timer is persistent */ }

// 启动常驻定时器
acquireBarTimer()

/**
 * 第 i 根柱子的高度（4 根错落，4~14px），基于相位用正弦波计算
 * @param i 柱子索引 0-3
 * @param phase 当前相位（Date.now()）
 */
export const getBarHeight = (i: number, phase: number): number => {
  const t = phase / 150 + i * 1.1
  return Math.round(4 + ((Math.sin(t) + 1) / 2) * 10)
}
