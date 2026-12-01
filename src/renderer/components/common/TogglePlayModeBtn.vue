<template>
  <!-- LX-N: 直接点击切换播放模式，无二次弹窗；只保留列表循环/随机/单曲循环 -->
  <button
    :class="$style.btn" :aria-label="isRadio ? $t('player__radio_play_mode') : nextTogglePlayName"
    :title="isRadio ? $t('player__radio_play_mode') : nextTogglePlayName"
    @click="handleClick"
  >
    <svg
      v-if="playMethod == 'listLoop'"
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      xlink="http://www.w3.org/1999/xlink"
      height="80%" viewBox="0 0 24 24" space="preserve"
    >
      <use xlink:href="#icon-list-loop" />
    </svg>
    <svg
      v-else-if="playMethod == 'random'"
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      xlink="http://www.w3.org/1999/xlink"
      width="100%" viewBox="0 0 24 24" space="preserve"
    >
      <use xlink:href="#icon-list-random" />
    </svg>
    <svg
      v-else-if="playMethod == 'singleLoop'"
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      xlink="http://www.w3.org/1999/xlink"
      width="100%" viewBox="0 0 24 24" space="preserve"
    >
      <use xlink:href="#icon-list-single-loop" />
    </svg>
    <svg v-else version="1.1" xmlns="http://www.w3.org/2000/svg" xlink="http://www.w3.org/1999/xlink" width="100%" viewBox="0 0 24 24" space="preserve">
      <use xlink:href="#icon-list-loop" />
    </svg>
  </button>
</template>

<script setup>
import { computed } from '@common/utils/vueTools'
import { getPlayMethod, isRadioPlaying } from '@renderer/core/player/playMethod'
import useNextTogglePlay from '@renderer/utils/compositions/useNextTogglePlay'

// the mode used (the radio: list repeat, locked)
const playMethod = computed(getPlayMethod)
const isRadio = computed(isRadioPlaying)

const {
  nextTogglePlayName,
  cyclePlayMode,
} = useNextTogglePlay()

const handleClick = () => {
  // 电台模式固定顺序，不允许切换
  if (isRadio.value) return
  cyclePlayMode()
}

</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.btn {
  position: relative;
  flex: none;
  justify-content: center;
  align-items: center;
  transition: color @transition-normal;
  cursor: pointer;
  background-color: transparent;
  border: none;
  width: 24px;
  height: 100%;
  display: flex;
  flex-flow: column nowrap;
  padding: 0;

  svg {
    transition: opacity @transition-fast;
    // (raised over a dynamic background that needs it: core/coverTone.ts)
    opacity: var(--secondary-icon-opacity, 0.5);
  }
  &:hover {
    svg {
      opacity: .9;
    }
  }
  &:active {
    svg {
      opacity: 1;
    }
  }
}
</style>
