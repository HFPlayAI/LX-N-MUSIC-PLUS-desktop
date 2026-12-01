import { appSetting, setTogglePlayMode } from '@renderer/store/setting'
import {
  computed,
} from '@common/utils/vueTools'
import { useI18n } from '@renderer/plugins/i18n'

// LX-N: 播放模式只保留三种，点击按钮直接按顺序轮换
const PLAY_MODES = ['listLoop', 'random', 'singleLoop'] as const

export default () => {
  const t = useI18n()
  // 当前模式名（作为按钮的提示）
  const nextTogglePlayName = computed(() => {
    switch (appSetting['player.togglePlayMethod']) {
      case 'listLoop': return t('player__play_toggle_mode_list_loop')
      case 'random': return t('player__play_toggle_mode_random')
      case 'singleLoop': return t('player__play_toggle_mode_single_loop')
      case 'list': return t('player__play_toggle_mode_list')
      default: return t('player__play_toggle_mode_off')
    }
  })

  // 兼容旧调用：直接设置指定模式
  const toggleNextPlayMode = (mode: LX.AppSetting['player.togglePlayMethod']) => {
    if (mode == appSetting['player.togglePlayMethod']) return
    setTogglePlayMode(mode)
  }

  // LX-N: 点击按钮直接切到下一种模式（列表循环 → 随机 → 单曲循环）
  const cyclePlayMode = () => {
    const current = appSetting['player.togglePlayMethod']
    let index = PLAY_MODES.indexOf(current as any)
    if (index < 0) index = 0
    else index = (index + 1) % PLAY_MODES.length
    const next = PLAY_MODES[index]
    if (next != current) setTogglePlayMode(next)
  }

  return {
    nextTogglePlayName,
    toggleNextPlayMode,
    cyclePlayMode,
  }
}
