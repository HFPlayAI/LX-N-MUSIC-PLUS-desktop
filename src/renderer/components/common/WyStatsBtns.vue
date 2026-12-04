<template>
  <div v-if="isWySong" :class="$style.container">
    <!-- 网易云喜欢：已登录且喜欢时红心实心（不喜欢数角标——接口拿不到真实数字） -->
    <div :class="$style.iconWrap">
      <button
        :class="[$style.btn, { [$style.liked]: isWyLiked }]"
        :aria-label="likeTitle"
        :title="likeTitle"
        ignore-tip
        @click.stop="handleToggleLike"
      >
        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" xlink:href="http://www.w3.org/1999/xlink" height="100%" viewBox="0 0 24 24" space="preserve">
          <use :xlink:href="isWyLiked ? '#icon-love' : '#icon-love-outline'" />
        </svg>
      </button>
    </div>
    <!-- 评论数：点击进入播放详情页的评论面板 -->
    <div :class="$style.iconWrap">
      <button :class="$style.btn" :aria-label="$t('music_comment_btn')" :title="$t('music_comment_btn')" ignore-tip @click.stop="handleOpenComment">
        <svg version="1.1" xmlns="http://www.w3.org/2000/svg" xlink:href="http://www.w3.org/1999/xlink" height="100%" viewBox="0 0 24 24" space="preserve">
          <use xlink:href="#icon-chat" />
        </svg>
      </button>
      <span v-if="commentCountText" :class="$style.count">{{ commentCountText }}</span>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, ref, watch } from '@common/utils/vueTools'
import { playMusicInfo } from '@renderer/store/player/state'
import { setShowPlayerDetail, setShowPlayComment } from '@renderer/store/player/action'
import { userState } from '@renderer/store/user'
import { appSetting } from '@renderer/store/setting'
import { toggleWyLikedSong } from '@renderer/store/user/action'
import musicSdk from '@renderer/utils/musicSdk'
import { useI18n } from '@renderer/plugins/i18n'
import { toast, toastSuccess } from '@renderer/utils/toast'

/** LX-N: 网易云数字显示：1-999 原样、999+、1W+、10W+ */
const formatCount = (n: number | null | undefined): string => {
  if (n == null || !Number.isFinite(n) || n < 0) return ''
  if (n < 1000) return String(n)
  if (n < 10000) return '999+'
  if (n < 100000) return '1W+'
  return '10W+'
}

export default {
  name: 'WyStatsBtns',
  setup() {
    const t = useI18n()

    const getMusicInfo = (m: any) => {
      if (m == null) return null
      if (typeof m === 'object' && 'progress' in m && m.metadata?.musicInfo) return m.metadata.musicInfo
      return m
    }
    const currentMusic = computed(() => getMusicInfo(playMusicInfo.musicInfo))
    const songId = computed(() => {
      const id = currentMusic.value?.songmid ?? currentMusic.value?.meta?.songId
      return id != null ? String(id) : null
    })
    const isWySong = computed(() => currentMusic.value?.source === 'wy')
    const isLoggedIn = computed(() => !!appSetting['common.wy_cookie'] && !!userState.wy_uid)
    const isWyLiked = computed(() => {
      const id = songId.value
      return !!id && isLoggedIn.value && userState.wy_liked_song_ids.has(id)
    })

    const commentCount = ref<number | null>(null)

    // 切换歌曲时拉取评论数（红心喜欢数接口拿不到真实值，已去掉该角标）
    watch(songId, (id) => {
      commentCount.value = null
      if (!id || !isWySong.value) return
      void musicSdk.wy.comment.getComment({ songmid: id }, 1, 20).then((res: any) => {
        if (songId.value == id) commentCount.value = res?.total ?? null
      }).catch(() => {})
    }, { immediate: true })

    const commentCountText = computed(() => formatCount(commentCount.value))

    const likeTitle = computed(() => {
      if (!isLoggedIn.value) return t('netease__like_login_required')
      return isWyLiked.value ? t('netease__liked') : t('netease__like')
    })

    const handleToggleLike = async() => {
      const id = songId.value
      if (!id || !isWySong.value) return
      if (!isLoggedIn.value) {
        toast(t('netease__like_login_required'))
        return
      }
      const willLike = !isWyLiked.value
      if (willLike) userState.wy_liked_song_ids.add(id)
      else userState.wy_liked_song_ids.delete(id)
      try {
        await toggleWyLikedSong(id, willLike)
        toastSuccess(willLike ? 'netease__like_success' : 'netease__unlike_success')
      } catch (e: any) {
        if (willLike) userState.wy_liked_song_ids.delete(id)
        else userState.wy_liked_song_ids.add(id)
        console.error('喜欢操作失败', e)
        toast(e?.message || t('netease__like_failed'))
      }
    }

    const handleOpenComment = () => {
      if (!isWySong.value) return
      setShowPlayerDetail(true)
      setShowPlayComment(true)
    }

    return {
      isWySong,
      isWyLiked,
      commentCountText,
      likeTitle,
      handleToggleLike,
      handleOpenComment,
    }
  },
}
</script>

<style lang="less" module>
.container {
  display: flex;
  flex: none;
  flex-flow: row nowrap;
  align-items: center;
  // 与右侧 ControlBtns 保持一致的间距（其 padding-left:20px，故这里补等宽右边距）
  gap: 15px;
  margin-left: 4px;
  margin-right: 20px;
}
// 图标容器：按钮 24x24 与右侧按钮同尺寸，数字绝对定位到右上角
.iconWrap {
  position: relative;
  flex: none;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  background: transparent;
  border: none;
  cursor: pointer;
  color: var(--color-button-font);
  opacity: .6;
  transition: opacity .2s;
  svg {
    width: 100%;
    height: 100%;
    flex: none;
    filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.2));
  }
  &:hover {
    opacity: 1;
  }
  &.liked {
    color: #ec4141;
    opacity: 1;
  }
}
// 右上角小字角标（模仿网易云：数字缩在图标右上角）
.count {
  position: absolute;
  top: -4px;
  right: -10px;
  font-size: 9px;
  line-height: 1;
  color: var(--color-550);
  white-space: nowrap;
  user-select: none;
  pointer-events: none;
  transform: scale(.9);
  transform-origin: left center;
}
</style>
