<template>
  <div :class="$style.cover">
    <!-- LX-N: 黑胶唱片：JS 驱动 transform 旋转（绕开 CSS Modules 下 @keyframes 被哈希导致动画失效的问题） -->
    <div :class="$style.disc" :style="{ transform: `rotate(${rotateDeg}deg)` }">
      <div :class="$style.grooves" />
      <div :class="$style.label">
        <base-image :src="displayPic" :class="$style.img" />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from '@common/utils/vueTools'
import { isPlay } from '@renderer/store/player/state'
import { displayPic } from '@renderer/core/displayPic'

// LX-N: 用 JS 累加角度驱动旋转，播放时转、暂停时停，绝对可靠
const rotateDeg = ref(0)
let rafId = 0
let lastTime = 0
let shouldRotate = false

const tick = (time) => {
  if (shouldRotate) {
    if (lastTime) {
      // 24 秒一圈（比原来慢一倍）=> 360 / 24000 度每毫秒 = 0.015
      rotateDeg.value = (rotateDeg.value + (time - lastTime) * 0.015) % 360
    }
    lastTime = time
  } else {
    lastTime = 0
  }
  rafId = requestAnimationFrame(tick)
}

watch(isPlay, val => {
  shouldRotate = val
}, { immediate: true })

onMounted(() => {
  rafId = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
})
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.cover {
  position: relative;
  flex: none;
  width: var(--content-width);
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.disc {
  position: relative;
  width: 94%;
  height: 94%;
  border-radius: 50%;
  background: radial-gradient(circle at center, #1c1c1c 0 17%, #0d0d0d 17% 100%);
  box-shadow: 0 0 6px var(--color-primary-alpha-500);
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform;
}
.grooves {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: repeating-radial-gradient(circle at center, rgba(255, 255, 255, .045) 0 2px, transparent 2px 7px);
  pointer-events: none;
}
.label {
  position: relative;
  width: 62%;
  height: 62%;
  border-radius: 50%;
  overflow: hidden;
  box-shadow: 0 0 0 4px rgba(0, 0, 0, .45);
  opacity: .95;
  :global(.pic) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 50%;
    box-shadow: none;
  }
}
.img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}
</style>
