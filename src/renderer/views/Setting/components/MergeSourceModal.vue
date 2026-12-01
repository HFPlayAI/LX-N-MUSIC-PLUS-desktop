<template lang="pug">
div(:class="$style.inline")
  h3#source_merge 合并优质源
  p(:class="$style.tip") 逐个检查全部自定义源，按平台实测取链速度，合成一个「按平台选最优」的源。合并过程会临时切换音源，可能打断正在播放的歌曲。

  div(:class="$style.row")
    span(:class="$style.label") 音质上限：{{ qualityLabel }}
    span(:class="$style.label") 达标阈值：
    div(style="--selection-width: 7rem;")
      base-selection(
        :list="speedList" :model-value="speedLimit" item-key="id" item-name="name"
        @update:model-value="handleSpeedChange")
  div(:class="$style.row")
    base-btn.btn(min :disabled="running" @click="handleMerge") {{ running ? '合并中…' : '开始合并' }}
    base-btn.btn(min :disabled="running" @click="handleCancel") 取消
    base-btn.btn(min @click="handleRestore") 还原

  p(v-if="progress" :class="$style.line") {{ progress.text }}（{{ progress.done }}/{{ progress.total }}）
  p(v-if="error" :class="[$style.line, $style.error]") ⚠ {{ error }}

  div(v-if="result" :class="$style.table")
    div(:class="$style.tableRow")
      span(:class="$style.c1") 平台
      span(:class="$style.c2") 采用源
      span(:class="$style.c3") 音质
      span(:class="$style.c4") 耗时
      span(:class="$style.c5") 结果
    div(v-for="o in result.outcomes" :key="o.platform" :class="$style.tableRow")
      span(:class="$style.c1") {{ platformLabel(o.platform) }}
      span(:class="$style.c2" :title="o.apiName") {{ o.apiName }}
      span(:class="$style.c3") {{ o.quality }}
      span(:class="$style.c4") {{ o.kind === 'hit' ? `${o.ms}ms` : '-' }}
      span(:class="$style.c5") {{ o.kind === 'hit' ? '实测达标' : '回退' }}
    p(:class="$style.line") {{ result.at }} · 阈值 {{ result.speedLimit }}ms · 检查 {{ result.scannedSources }}/{{ result.totalSources }} 个源 · {{ result.hitCount }}/4 平台达标 · {{ result.attempts }} 次探测
    p(:class="$style.line") 内嵌 {{ result.embedded.length }} 个源脚本（{{ result.embedded.join('、') }}）
    p(v-if="result.probeSongs.length" :class="$style.line") 探测歌曲：{{ probeSongText }}
</template>

<script>
import { ref, computed } from '@common/utils/vueTools'
import { appSetting, updateSetting } from '@renderer/store/setting'
import { dialog } from '@renderer/plugins/Dialog'
import {
  runMergeSources, loadMergeResult, restoreBeforeMerge, MergeCancelledError,
  PLATFORM_LABELS, SPEED_LIMIT_OPTIONS,
} from '@renderer/core/mergeSource'

const QUALITY_LABELS = {
  '128k': '128K',
  '320k': '320K',
  flac: 'FLAC',
  flac24bit: 'FLAC 24BIT',
}

export default {
  name: 'MergeSourceInline',
  setup() {
    const running = ref(false)
    const progress = ref(null)
    const result = ref(null)
    const error = ref('')

    const speedList = SPEED_LIMIT_OPTIONS.map(v => ({ id: v, name: `${v} ms` }))
    const speedLimit = computed(() => appSetting['player.mergeSpeedLimit'])
    const qualityLabel = computed(() => QUALITY_LABELS[appSetting['player.playQuality']] ?? String(appSetting['player.playQuality']).toUpperCase())
    const probeSongText = computed(() => {
      return (result.value?.probeSongs ?? []).map(s => `${PLATFORM_LABELS[s.platform] ?? s.platform}《${s.songName}》[${s.from === 'board' ? '实时歌单' : '内置曲库'}]`).join(' · ')
    })

    return {
      running,
      progress,
      result,
      error,
      speedList,
      speedLimit,
      qualityLabel,
      probeSongText,
      platformLabel: (p) => PLATFORM_LABELS[p] ?? p,
    }
  },
  mounted() {
    void loadMergeResult().then(r => { if (r) this.result = r }).catch(() => {})
  },
  methods: {
    handleSpeedChange(v) {
      updateSetting({ 'player.mergeSpeedLimit': Number(v) })
    },
    async handleMerge() {
      const ok = await dialog({
        message: `按「当前音源 → 列表顺序」逐个检查全部自定义源；只测还没拿下的平台，4 个平台全部达标立即停止。\n\n每平台独立从该平台内置歌单随机抽 1 首歌测试，不会拿当前播放歌曲去测其它平台。\n\n判定：在音质 ${appSetting['player.playQuality']} 取链成功且响应 < ${appSetting['player.mergeSpeedLimit']}ms。\n\n合并过程会临时切换音源，可能打断正在播放的歌曲。`,
        confirmButtonText: '开始合并',
        showCancel: true,
      })
      if (!ok) return
      this.running = true
      this.error = ''
      this.progress = null
      this.cancelled = false
      try {
        this.result = await runMergeSources({
          onProgress: (p) => { this.progress = p },
          isCancelled: () => this.cancelled,
        })
        void dialog({ message: '合并完成，已切换为「合并优质源」', confirmButtonText: '确定' })
      } catch (err) {
        if (err instanceof MergeCancelledError) this.error = '已取消，音源已还原'
        else this.error = err instanceof Error ? err.message : String(err)
      } finally {
        this.running = false
      }
    },
    handleCancel() {
      this.cancelled = true
    },
    async handleRestore() {
      const changed = await restoreBeforeMerge()
      if (!changed) void dialog({ message: '没有可还原的记录', confirmButtonText: '确定' })
    },
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.inline {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--color-divider);
}

.tip {
  margin: 6px 0 10px;
  color: var(--color-font-label);
  line-height: 1.5;
}

.row {
  display: flex;
  flex-flow: row wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.label {
  color: var(--color-font-label);
}

.line {
  margin: 4px 0;
  color: var(--color-font-label);
  line-height: 1.5;
  word-break: break-all;
}

.error { color: var(--color-error); }

.table {
  margin-top: 8px;
  border-top: 1px solid var(--color-divider);
  padding-top: 6px;
}

.tableRow {
  display: flex;
  flex-flow: row nowrap;
  align-items: center;
  padding: 3px 0;
  font-size: 12px;
}

.c1 { flex: 0.9; }
.c2 { flex: 2.6; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.c3 { flex: 1; }
.c4 { flex: 0.9; }
.c5 { flex: 1.2; }
</style>
