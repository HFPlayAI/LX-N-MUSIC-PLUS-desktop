<template>
  <div :class="$style.container">
    <div :class="$style.topBar">
      <h2 :class="$style.title">
        {{ $t('local__title') }} <span :class="$style.count">{{ $t('local__count', { num: allSongs.length }) }}</span>
      </h2>
      <a :class="$style.selectDir" role="link" @click="showDirModal = true">{{ $t('local__select_dir') }} <svg-icon name="angle-right-solid" /></a>
    </div>

    <div :class="$style.toolbar">
      <div :class="$style.leftBtns">
        <button type="button" :class="$style.playAll" :disabled="!allSongs.length" @click="playLocalSongs(allSongs, 0)">
          <svg-icon name="play" /> {{ $t('play_all') }}
        </button>
        <button type="button" :class="$style.iconBtn" :title="$t('local__refresh')" @click="refresh">
          <svg-icon name="refresh" />
        </button>
        <!-- LX-N: 批量按钮（勾选后显示批量删除按钮） -->
        <button
          type="button" :class="$style.iconBtn" :title="$t('batch_select')"
          @click="toggleMultimode"
        ><svg-icon name="multiple" /></button>
        <template v-if="multimode && selectedIds.length">
          <button type="button" :class="$style.batchBtn" @click="batchRemoveList">{{ $t('local__remove_list') }}</button>
          <button type="button" :class="$style.batchBtn" @click="batchRemoveDisk">{{ $t('local__remove_disk') }}</button>
        </template>
      </div>
      <div :class="$style.rightBtns">
        <div :class="$style.searchBox">
          <svg-icon name="search" />
          <input v-model="keyword" type="text" :placeholder="$t('search')" />
        </div>
        <div :class="$style.viewTabs">
          <button
            v-for="v in views" :key="v" type="button"
            :class="[$style.viewTab, { [$style.active]: view == v }]" @click="setView(v)"
          >{{ $t(`local__view_${v}`) }}</button>
        </div>
      </div>
    </div>

    <div :class="$style.body">
      <!-- 左侧分组（歌手/专辑/文件夹） -->
      <div v-if="view != 'default'" :class="$style.sidebar">
        <button
          v-for="(g, gi) in groups" :key="g.name" type="button"
          :class="[$style.groupItem, { [$style.active]: gi == activeGroup }]"
          @click="activeGroup = gi"
        >
          <span :class="$style.groupIcon"><svg-icon :name="view == 'artist' ? 'music_heart' : view == 'album' ? 'albums' : 'folder'" /></span>
          <span :class="$style.groupInfo">
            <span :class="$style.groupName">{{ g.name }}</span>
            <span :class="$style.groupCount">{{ g.songs.length }}{{ $t('local__song_unit') }}</span>
          </span>
        </button>
        <div v-if="!groups.length" :class="$style.emptyTip">{{ $t('local__empty_tip') }}</div>
      </div>

      <!-- 歌曲列表 -->
      <div :class="$style.listPane">
        <div :class="$style.listHeader">
          <span :class="$style.colNum">
            <!-- LX-N: 批量模式下 # 变全选复选框 -->
            <base-checkbox
              v-if="multimode" id="local_music_select_all" :aria-label="$t('select_all')"
              :model-value="selectAll" :disabled="!displaySongs.length"
              @update:model-value="toggleSelectAll"
            />
            <template v-else>#</template>
          </span>
          <span :class="$style.colTitle">{{ $t('music_name') }}</span>
          <span :class="$style.colAlbum">{{ $t('music_album') }}</span>
          <span :class="$style.colTime">{{ $t('music_time') }}</span>
          <span :class="$style.colSize">{{ $t('local__size') }}</span>
        </div>
        <div :class="[$style.listBody, 'scroll']">
          <div
            v-for="(song, i) in displaySongs" :key="song.id" :id="`local_row_${song.id}`"
            :class="[$style.row, { [$style.songPlaying]: isActiveItem(song), [$style.selected]: selectedIds.includes(song.id) }]"
            @dblclick="!multimode && playLocalSongs(displaySongs, i)"
            @click="multimode && toggleSelect(song.id)"
            @contextmenu.prevent="openRowMenu($event, song)"
          >
            <span :class="$style.colNum">
              <base-checkbox
                v-if="multimode" :id="`local_song_${i}`" :model-value="selectedIds.includes(song.id)"
                @update:model-value="toggleSelect(song.id)"
              />
              <span v-else-if="isActiveItem(song)" class="play-bars"><i v-for="barIndex in 4" :key="barIndex" :style="{ height: getBarHeight(barIndex - 1, barPhase) + 'px' }" /></span>
              <template v-else>{{ String(i + 1).padStart(2, '0') }}</template>
            </span>
            <span :class="$style.colTitle">
              <span :class="$style.songName">{{ song.name }}</span>
              <span v-if="song.singer" :class="$style.songSinger">{{ song.singer }}</span>
            </span>
            <span :class="$style.colAlbum">{{ song.meta.albumName || '' }}</span>
            <span :class="$style.colTime">{{ song.interval }}</span>
            <span :class="$style.colSize">{{ formatSize(song) }}</span>
          </div>
          <div v-if="!displaySongs.length" :class="$style.emptyTip">{{ $t('local__empty_tip') }}</div>
        </div>
      </div>
    </div>

    <!-- 右键菜单 -->
    <base-menu
      v-model="showRowMenu" :menus="rowMenus" :xy="menuXY" item-name="name"
      @menu-click="handleRowMenuClick"
    />

    <!-- 选择目录弹窗 -->
    <material-modal :show="showDirModal" width="440px" bg-close teleport="#view" @close="showDirModal = false">
      <h3 :class="$style.modalTitle">{{ $t('local__select_dir_title') }}</h3>
      <div :class="$style.modalBody">
        <p :class="$style.modalTip">{{ $t('local__select_dir_tip') }}</p>
        <div :class="$style.dirList">
          <label v-for="(d, i) in dirs" :key="i" :class="$style.dirItem">
            <input v-model="d.enabled" type="checkbox" />
            <span :class="$style.dirName">{{ d.name || d.path }}</span>
          </label>
        </div>
        <!-- LX-N: 扫描进度（isScanning 期间全程显示，含读取目录阶段） -->
        <div v-if="isScanning" :class="$style.progressWrap">
          <div :class="$style.progressText">
            {{ scanProgress.total > 0 ? `${$t('local__scanning')} ${scanProgress.done}/${scanProgress.total}` : $t('local__reading_dirs') }}
          </div>
          <div :class="$style.progressBar"><div :class="$style.progressFill" :style="{ width: scanPercent + '%' }" /></div>
        </div>
        <div :class="$style.modalActions">
          <button type="button" :class="$style.addDirBtn" :disabled="isScanning" @click="addDir">{{ $t('local__add_dir') }}</button>
          <button type="button" :class="$style.confirmBtn" :disabled="isScanning" @click="confirmDirs">{{ isScanning ? $t('local__scanning') : $t('confirm') }}</button>
        </div>
      </div>
    </material-modal>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, nextTick } from '@common/utils/vueTools'
import { useI18n } from '@renderer/plugins/i18n'
import { dialog } from '@renderer/plugins/Dialog'
import { showSelectDialog, openDirInExplorer } from '@renderer/utils/ipc'
import { isPlay, playMusicInfo } from '@renderer/store/player/state'
import { barPhase, acquireBarTimer, releaseBarTimer, getBarHeight } from '@renderer/utils/playBars'
import {
  localMusicState, initLocalMusic, scanLocalMusic, setLocalDirs,
  artistGroups, albumGroups, folderGroups, playLocalSongs,
  removeFromList, removeFromDisk, locateSongId,
} from '@renderer/store/localMusic'

const VIEWS = ['default', 'artist', 'album', 'folder']

export default {
  name: 'LocalMusic',
  setup() {
    const t = useI18n()
    const view = ref('default')
    const activeGroup = ref(0)
    const keyword = ref('')
    // LX-N: 批量选择
    const multimode = ref(false)
    const selectedIds = ref([])
    // LX-N: 播放光柱
    const isActiveItem = (item) => {
      if (!isPlay.value) return false
      const info = playMusicInfo.musicInfo
      if (!info) return false
      return String(info.id) === String(item.id) && info.source === item.source
    }
    const showDirModal = ref(false)
    const dirs = ref([])
    // LX-N: 扫描进度
    const isScanning = ref(false)
    const scanProgress = ref({ done: 0, total: 0 })
    const scanPercent = computed(() => scanProgress.value.total ? Math.round(scanProgress.value.done / scanProgress.value.total * 100) : 0)

    const allSongs = computed(() => localMusicState.songs)
    // LX-N: 播放光柱定时器（须在 allSongs 定义后，否则 TDZ 导致组件崩溃白屏）
    const hasBarPlaying = computed(() => allSongs.value.some(isActiveItem))
    watch(hasBarPlaying, has => {
      if (has) {
        acquireBarTimer()
      } else {
        releaseBarTimer()
      }
    })
    const groups = computed(() => {
      switch (view.value) {
        case 'artist': return artistGroups.value
        case 'album': return albumGroups.value
        case 'folder': return folderGroups.value
        default: return []
      }
    })

    const displaySongs = computed(() => {
      let songs = view.value === 'default' ? allSongs.value : (groups.value[activeGroup.value]?.songs ?? [])
      const kw = keyword.value.trim().toLowerCase()
      if (kw) {
        songs = songs.filter(s =>
          s.name.toLowerCase().includes(kw) || s.singer.toLowerCase().includes(kw) || (s.meta.albumName ?? '').toLowerCase().includes(kw))
      }
      return songs
    })

    const setView = v => {
      view.value = v
      activeGroup.value = 0
    }

    const refresh = async() => {
      await scanLocalMusic()
    }

    // LX-N: 批量选择
    const toggleMultimode = () => {
      multimode.value = !multimode.value
      if (!multimode.value) selectedIds.value = []
    }
    const toggleSelect = id => {
      const idx = selectedIds.value.indexOf(id)
      if (idx >= 0) selectedIds.value.splice(idx, 1)
      else selectedIds.value.push(id)
    }
    // LX-N: 全选/取消全选（基于当前显示的列表）
    const selectAll = computed(() => displaySongs.value.length > 0 && displaySongs.value.every(s => selectedIds.value.includes(s.id)))
    const toggleSelectAll = (all) => {
      if (all) {
        selectedIds.value = Array.from(new Set([...selectedIds.value, ...displaySongs.value.map(s => s.id)]))
      } else {
        const visibleIds = new Set(displaySongs.value.map(s => s.id))
        selectedIds.value = selectedIds.value.filter(id => !visibleIds.has(id))
      }
    }
    const batchRemoveList = () => {
      if (!selectedIds.value.length) return
      removeFromList([...selectedIds.value])
      selectedIds.value = []
      multimode.value = false
    }
    const batchRemoveDisk = async() => {
      if (!selectedIds.value.length) return
      const ok = await dialog.confirm({ message: t('local__batch_remove_disk_tip', { num: selectedIds.value.length }) })
      if (!ok) return
      await removeFromDisk([...selectedIds.value])
      selectedIds.value = []
      multimode.value = false
    }

    const formatSize = song => {
      // 从文件路径取大小（元数据里没有size时用 --）
      return song.meta.size ?? '--'
    }

    // 右键菜单
    const showRowMenu = ref(false)
    const menuXY = ref({ x: 0, y: 0 })
    const selectedSong = ref(null)
    const rowMenus = computed(() => [
      { name: t('local__open_folder'), action: 'openFolder' },
      { name: t('local__remove_list'), action: 'removeList' },
      { name: t('local__remove_disk'), action: 'removeDisk' },
    ])
    const openRowMenu = (event, song) => {
      selectedSong.value = song
      menuXY.value = { x: event.pageX, y: event.pageY }
      showRowMenu.value = true
    }
    const handleRowMenuClick = async({ action }) => {
      const song = selectedSong.value
      if (!song) return
      if (action == 'openFolder') void openDirInExplorer(song.meta.filePath)
      else if (action == 'removeList') removeFromList([song.id])
      else if (action == 'removeDisk') {
        const ok = await dialog.confirm({ message: t('local__remove_disk_tip', { name: song.name }) })
        if (ok) await removeFromDisk([song.id])
      }
    }

    // 目录弹窗
    const addDir = async() => {
      const result = await showSelectDialog({ properties: ['openDirectory', 'multiSelections'] })
      if (result.canceled || !result.filePaths?.length) return
      for (const p of result.filePaths) {
        if (!dirs.value.some(d => d.path == p)) {
          dirs.value.push({ path: p, name: p.split(/[\\/]/).pop() ?? p, enabled: true })
        }
      }
    }
    const confirmDirs = () => {
      // LX-N: 不关弹窗，在弹窗内显示扫描进度，完成后关弹窗并自动刷新列表
      isScanning.value = true
      scanProgress.value = { done: 0, total: 0 }
      void setLocalDirs(dirs.value.map(d => ({ ...d })), (done, total) => {
        scanProgress.value = { done, total }
      }).then(() => {
        isScanning.value = false
        showDirModal.value = false
        scanProgress.value = { done: 0, total: 0 }
      }).catch(err => {
        isScanning.value = false
        console.error('扫描本地音乐失败', err)
      })
    }

    watch(showDirModal, val => {
      if (val) dirs.value = localMusicState.dirs.map(d => ({ ...d }))
    })
    watch(groups, () => {
      if (activeGroup.value >= groups.value.length) activeGroup.value = 0
    })
    // LX-N: 双击音频文件后切回默认视图并滚动定位到该行
    watch(locateSongId, (id) => {
      if (!id) { return }
      view.value = 'default'
      activeGroup.value = 0
      keyword.value = ''
      void nextTick(() => {
        void nextTick(() => {
          const row = document.getElementById(`local_row_${id}`)
          if (row) { row.scrollIntoView({ block: 'center' }) }
        })
      })
    })

    onMounted(async() => {
      await initLocalMusic()
      if (!localMusicState.dirs.some(d => d.path) && !localMusicState.songs.length) showDirModal.value = true
    })

    return {
      t,
      view,
      views: VIEWS,
      activeGroup,
      keyword,
      showDirModal,
      dirs,
      isScanning,
      scanProgress,
      scanPercent,
      allSongs,
      groups,
      displaySongs,
      setView,
      refresh,
      formatSize,
      isActiveItem,
      barPhase,
      getBarHeight,
      multimode,
      selectedIds,
      toggleMultimode,
      toggleSelect,
      selectAll,
      toggleSelectAll,
      batchRemoveList,
      batchRemoveDisk,
      showRowMenu,
      menuXY,
      rowMenus,
      openRowMenu,
      handleRowMenuClick,
      addDir,
      confirmDirs,
      playLocalSongs,
    }
  },
}
</script>

<style lang="less" module>
@import '@renderer/assets/styles/layout.less';

.container {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 16px 20px;
  overflow: hidden;
}
.topBar { display: flex; align-items: center; justify-content: space-between; flex: none; }
.title { font-size: 20px; margin: 0; }
.count { font-size: 12px; color: var(--color-font-label); font-weight: normal; margin-left: 6px; }
.selectDir { color: var(--color-primary); cursor: pointer; font-size: 13px; }

.toolbar { display: flex; align-items: center; justify-content: space-between; flex: none; margin: 16px 0 12px; position: relative; }
.leftBtns, .rightBtns { display: flex; align-items: center; gap: 8px; }
.playAll { display: flex; align-items: center; gap: 4px; background: var(--color-primary); color: #fff; border: none; border-radius: 16px; padding: 6px 14px; cursor: pointer; }
.playAll svg { width: 14px; height: 14px; }
.iconBtn { width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; background: var(--color-primary-light-300-alpha-900); border: none; border-radius: 6px; cursor: pointer; color: var(--color-font); }
.iconBtn svg { width: 16px; height: 16px; }
.moreMenu { position: absolute; top: 38px; left: 70px; z-index: 10; background: var(--color-primary-light-200-alpha-900); border-radius: 6px; padding: 4px; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
.moreMenu button { display: block; width: 100%; padding: 6px 12px; background: none; border: none; color: var(--color-font); cursor: pointer; text-align: left; }
.searchBox { display: flex; align-items: center; gap: 4px; border: 1px solid var(--color-primary-light-300-alpha-900); border-radius: 16px; padding: 4px 10px; }
.searchBox svg { width: 14px; height: 14px; }
.searchBox input { border: none; outline: none; background: transparent; color: var(--color-font); width: 120px; font-size: 12px; }
.viewTabs { display: flex; background: var(--color-primary-light-300-alpha-900); border-radius: 16px; padding: 2px; }
.viewTab { padding: 4px 14px; border: none; background: transparent; color: var(--color-font-label); border-radius: 14px; cursor: pointer; font-size: 12px; }
.viewTab.active { background: var(--color-primary-light-400-alpha-400); color: var(--color-primary); }

.body { display: flex; flex: 1; min-height: 0; gap: 12px; }
.sidebar { flex: none; width: 150px; overflow-y: auto; border-right: 1px solid var(--color-primary-light-300-alpha-900); padding-right: 8px; }
.groupItem { display: flex; align-items: center; gap: 8px; width: 100%; padding: 8px; border: none; background: transparent; border-radius: 6px; cursor: pointer; color: var(--color-font); text-align: left; }
.groupItem.active { background: var(--color-primary-light-400-alpha-400); }
.groupIcon svg { width: 20px; height: 20px; }
.groupInfo { display: flex; flex-direction: column; min-width: 0; }
.groupName { font-size: 13px; .mixin-ellipsis-1(); }
.groupCount { font-size: 11px; color: var(--color-font-label); }
.listPane { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.listHeader, .row { display: flex; align-items: center; gap: 8px; padding: 0 10px; }
.listHeader { flex: none; height: 32px; color: var(--color-font-label); font-size: 12px; border-bottom: 1px solid var(--color-primary-light-300-alpha-900); }
.listBody { flex: 1; overflow-y: auto; }
.row { height: 48px; cursor: default; }
.row:hover { background: var(--color-primary-light-300-alpha-900); }
.row.songPlaying { background: var(--color-primary-light-400-alpha-400); }
.row.selected { background: var(--color-primary-light-400-alpha-400); }
.batchBtn { padding: 6px 12px; border-radius: 16px; border: none; background: var(--color-primary-light-300-alpha-900); color: var(--color-font); cursor: pointer; font-size: 12px; white-space: nowrap; }
.batchBtn:hover { background: var(--color-primary-light-400-alpha-400); }
.colNum { flex: none; width: 30px; color: var(--color-font-label); font-size: 12px; }
.colTitle { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.songName { font-size: 15px; .mixin-ellipsis-1(); }
.songSinger { font-size: 12px; color: var(--color-font-label); .mixin-ellipsis-1(); }
.colAlbum { flex: none; width: 25%; color: var(--color-font-label); font-size: 12px; .mixin-ellipsis-1(); }
.colTime { flex: none; width: 60px; color: var(--color-font-label); font-size: 12px; }
.colSize { flex: none; width: 70px; color: var(--color-font-label); font-size: 12px; }
.emptyTip { padding: 40px 0; text-align: center; color: var(--color-font-label); font-size: 13px; }

.modalTitle { margin: 16px 16px 0; font-size: 16px; text-align: center; }
.progressWrap { padding: 4px 0 12px; }
.progressText { font-size: 12px; color: var(--color-font-label); margin-bottom: 6px; }
.progressBar { height: 4px; background: var(--color-primary-light-300-alpha-900); border-radius: 2px; overflow: hidden; }
.progressFill { height: 100%; background: var(--color-primary); transition: width .2s ease; }
.modalBody { padding: 16px; }
.modalTip { font-size: 12px; color: var(--color-font-label); margin: 0 0 12px; }
.dirList { display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px; }
.dirItem { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.dirName { font-size: 13px; }
.modalActions { display: flex; gap: 10px; justify-content: flex-end; }
.addDirBtn, .confirmBtn { padding: 7px 18px; border-radius: 20px; cursor: pointer; font-size: 13px; }
.addDirBtn { background: transparent; border: 1px solid var(--color-primary); color: var(--color-primary); }
.confirmBtn { background: var(--color-primary); border: none; color: #fff; }
</style>
