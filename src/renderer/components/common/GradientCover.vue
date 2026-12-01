<template>
  <div :class="$style.cover" :style="{ background: gradient }">
    <span :class="$style.text">{{ text }}</span>
  </div>
</template>

<script>
import { computed } from '@common/utils/vueTools'

// 根据文字生成稳定的渐变色（同一标题每次颜色一致）
const hashString = (str) => {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash)
  }
  return Math.abs(hash)
}

export default {
  name: 'GradientCover',
  props: {
    text: {
      type: String,
      default: '',
    },
  },
  setup(props) {
    const gradient = computed(() => {
      const h = hashString(props.text || 'music')
      const hue = h % 360
      const hue2 = (hue + 40 + (h % 40)) % 360
      return `linear-gradient(135deg, hsl(${hue}, 55%, 62%), hsl(${hue2}, 60%, 48%))`
    })
    return { gradient }
  },
}
</script>

<style lang="less" module>
.cover {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
.text {
  padding: 0 8%;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: #fff;
  text-align: center;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  user-select: none;
  word-break: break-all;
}
</style>
