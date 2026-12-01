import { computed, ref, reactive, nextTick } from '@common/utils/vueTools'
import musicSdk from '@renderer/utils/musicSdk'
import { useI18n } from '@renderer/plugins/i18n'
import { hasDislike } from '@renderer/core/dislikeList'
import { userState } from '@renderer/store/user'
import { appSetting } from '@renderer/store/setting'
import { hasMusicFile } from '@renderer/core/music/downloaded'
import { getDownloadList } from '@renderer/store/download/action'

export default ({
  props,
  assertApiSupport,
  emit,

  handleShowDownloadModal,
  handlePlayMusic,
  handlePlayMusicLater,
  handleSongRadio,
  handleOpenFile,
  handleSearch,
  handleShowMusicAddModal,
  handleOpenMusicDetail,
  handleDislikeMusic,
  handleLikeMusic,
}) => {
  const itemMenuControl = reactive({
    play: true,
    like: false,
    isLiked: false,
    addTo: true,
    playLater: true,
    download: true,
    file: false,
    search: true,
    sourceDetail: true,
    dislike: true,
  })
  const t = useI18n()
  // (the songs downloaded: the menu shows their file)
  getDownloadList()
  const menuLocation = reactive({ x: 0, y: 0 })
  const isShowItemMenu = ref(false)

  const menus = computed(() => {
    return [
      {
        name: t('list__play'),
        action: 'play',
        disabled: !itemMenuControl.play,
      },
      {
        name: t('list__download'),
        action: 'download',
        disabled: !itemMenuControl.download,
      },
      {
        // (a song downloaded, a local song: its file in the folder)
        name: t('list__file'),
        action: 'file',
        hide: !itemMenuControl.file,
      },
      {
        name: t('netease__play_next'),
        action: 'playLater',
        disabled: !itemMenuControl.playLater,
      },
      {
        // LX-N: 仅网易云歌曲 + 已登录时显示
        name: itemMenuControl.isLiked ? t('list__unlike') : t('list__like'),
        action: 'like',
        hide: !itemMenuControl.like,
      },
      {
        name: t('list__add_to'),
        action: 'addTo',
        disabled: !itemMenuControl.addTo,
      },
    ]
  })

  const showMenu = (event, musicInfo) => {
    itemMenuControl.sourceDetail = !!musicSdk[musicInfo.source]?.getMusicDetailPageUrl
    // this.listMenu.itemMenuControl.play =
    //   this.listMenu.itemMenuControl.playLater =
    itemMenuControl.download = assertApiSupport(musicInfo.source)

    // LX-N: 网易云喜欢：仅 wy 歌曲 + 已登录 Cookie 才显示
    const isWySong = musicInfo.source === 'wy'
    const isLoggedIn = !!appSetting['common.wy_cookie'] && !!userState.wy_uid
    const songId = musicInfo.songmid ?? musicInfo.meta?.songId
    itemMenuControl.like = isWySong && isLoggedIn && songId != null
    itemMenuControl.isLiked = itemMenuControl.like && userState.wy_liked_song_ids.has(String(songId))

    itemMenuControl.dislike = !hasDislike(musicInfo)
    itemMenuControl.file = hasMusicFile(musicInfo)
    // (the download tasks not loaded yet: the menu shows the file once they are)
    if (!itemMenuControl.file && musicInfo.source != 'local') {
      getDownloadList().then(() => {
        itemMenuControl.file = hasMusicFile(musicInfo)
      }).catch(() => {})
    }

    if (props.checkApiSource) {
      itemMenuControl.playLater =
      itemMenuControl.play =
        itemMenuControl.download
    }

    menuLocation.x = event.pageX
    menuLocation.y = event.pageY

    if (isShowItemMenu.value) return
    emit('show-menu')
    nextTick(() => {
      isShowItemMenu.value = true
    })
  }

  const hideMenu = () => {
    isShowItemMenu.value = false
  }

  const menuClick = (action, index) => {
    // console.log(action)
    hideMenu()
    if (!action) return

    switch (action.action) {
      case 'download':
        handleShowDownloadModal(index)
        break
      case 'play':
        handlePlayMusic(index)
        break
      case 'playLater':
        handlePlayMusicLater(index)
        break
      case 'like':
        handleLikeMusic(index)
        break
      case 'songRadio':
        handleSongRadio(index)
        break
      case 'file':
        handleOpenFile(index)
        break
      case 'search':
        handleSearch(index)
        break
      case 'addTo':
        handleShowMusicAddModal(index)
        break
      case 'sourceDetail':
        handleOpenMusicDetail(index)
        break
      case 'dislike':
        handleDislikeMusic(index)
        break
    }
  }

  return {
    menus,
    menuLocation,
    isShowItemMenu,
    showMenu,
    menuClick,
  }
}
