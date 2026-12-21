<template lang="pug">
div(:class="$style.inline")
  h3#source_repo GitHub 音源自动更新
  p(:class="$style.tip") 仓库：{{ repoUrl }}（每次更新会清空当前全部自定义音源，再导入仓库「优质」目录中的最新一批音源；更新或合并时可能打断正在播放的歌曲）

  p(:class="$style.line") 仓库版本：{{ lastState.tag || '尚未同步' }} · 上次检查：{{ formatTime(lastState.checkedAt) }}
  p(:class="$style.line") 内置 {{ SOURCE_MIRROR_COUNT }} 个镜像节点 + {{ SOURCE_MIRROR_NODE_SOURCE_COUNT }} 个在线节点源 · 上次线路：{{ lastState.mirror || (lastState.tag ? '旧版本未记录' : '尚未更新') }}
  p(:class="$style.line") 检查版本和下载均优先直连 GitHub；失败后自动切换镜像并轮换线路，测速结果缓存 1 小时。

  div(:class="$style.row")
    base-btn.btn(min :disabled="running || testingMirrors" @click="handleUpdate") {{ running ? '正在更新…' : '检查并更新音源' }}
    base-btn.btn(min :disabled="running || testingMirrors" @click="handleMirrorTest") {{ testingMirrors ? '正在测速…' : '测速镜像' }}

  base-checkbox(
    id="setting_source_repo_auto_update"
    :model-value="appSetting['common.sourceRepoAutoUpdate']"
    label="启动后自动检查并更新（每 24 小时）"
    @update:model-value="updateSetting({ 'common.sourceRepoAutoUpdate': $event })")
  base-checkbox(
    id="setting_source_repo_auto_merge"
    :model-value="appSetting['common.sourceRepoAutoMerge']"
    label="当前使用「合并优质源」时，更新后自动重新合并"
    @update:model-value="updateSetting({ 'common.sourceRepoAutoMerge': $event })")
  base-checkbox(
    id="setting_source_repo_auto_merge_schedule"
    :model-value="appSetting['common.sourceRepoAutoMergeSchedule']"
    label="启动后自动合并优质源（每 24 小时）"
    @update:model-value="updateSetting({ 'common.sourceRepoAutoMergeSchedule': $event })")

  p(v-if="progress" :class="$style.line") 进度：{{ progress }}
  p(v-if="mirrorResult" :class="$style.line")
    | 镜像测速：已测 {{ mirrorResult.tested }} 个，可用 {{ mirrorResult.available }} 个
    template(v-if="mirrorResult.fastest") ，最快 {{ mirrorResult.fastest }}（{{ mirrorResult.fastestLatency }}ms）
    template(v-else) ，暂无可用节点
    |  · {{ mirrorResult.source }}
  p(v-if="error" :class="[$style.line, $style.error]") ⚠ {{ error }}
</template>

<script>
import { ref } from '@common/utils/vueTools'
import { appSetting, updateSetting } from '@renderer/store/setting'
import { toast } from '@renderer/utils/toast'
import {
  checkAndUpdateSourceRepo,
  getSourceRepoLastState,
  isSourceRepoUpdating,
  SOURCE_MIRROR_COUNT,
  SOURCE_MIRROR_NODE_SOURCE_COUNT,
  SOURCE_REPO_URL,
  testSourceRepoMirrors,
} from '@renderer/core/sourceRepoUpdater'

const formatTime = (time) => {
  if (!time) return '尚未检查'
  const date = new Date(time)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export default {
  name: 'SourceRepoUpdater',
  setup() {
    const running = ref(false)
    const testingMirrors = ref(false)
    const progress = ref('')
    const error = ref('')
    const mirrorResult = ref(null)
    const lastState = ref({
      tag: '',
      checkedAt: 0,
      updatedAt: 0,
      mirror: '',
    })

    const refreshState = async() => {
      const state = await getSourceRepoLastState()
      lastState.value = state
    }

    return {
      appSetting,
      updateSetting,
      running,
      testingMirrors,
      progress,
      error,
      mirrorResult,
      lastState,
      SOURCE_MIRROR_COUNT,
      SOURCE_MIRROR_NODE_SOURCE_COUNT,
      repoUrl: SOURCE_REPO_URL.replace('https://', ''),
      formatTime,
      refreshState,
    }
  },
  mounted() {
    void this.refreshState().catch(() => {})
  },
  methods: {
    async handleUpdate() {
      if (isSourceRepoUpdating()) {
        this.error = '后台正在更新音源，请稍候'
        return
      }
      this.running = true
      this.progress = ''
      this.error = ''
      try {
        const result = await checkAndUpdateSourceRepo({
          onProgress: (text) => { this.progress = text },
        })
        toast(result.message, { duration: 4000 })
        await this.refreshState()
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        this.error = message
        toast(message, { duration: 4000 })
      } finally {
        this.running = false
      }
    },
    async handleMirrorTest() {
      if (isSourceRepoUpdating()) {
        this.error = '后台正在更新音源，请稍候'
        return
      }
      this.testingMirrors = true
      this.error = ''
      try {
        const result = await testSourceRepoMirrors()
        this.mirrorResult = result
        if (result.fastest) {
          toast(`镜像可用 ${result.available}/${result.tested}，最快 ${result.fastest} ${result.fastestLatency}ms`, { duration: 4000 })
        } else {
          toast(`已测 ${result.tested} 个镜像，当前均不可用`, { duration: 4000 })
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        this.error = message
        toast(message, { duration: 4000 })
      } finally {
        this.testingMirrors = false
      }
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

.line {
  margin: 4px 0;
  color: var(--color-font-label);
  line-height: 1.5;
  word-break: break-all;
}

.error { color: var(--color-error); }
</style>
