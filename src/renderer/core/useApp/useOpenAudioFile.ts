// LX-N: 双击音频文件打开（文件关联）
// 冷启动：envParams.openFiles 带路径；应用已运行：主进程 second-instance 推送事件
import { onBeforeUnmount } from '@common/utils/vueTools'
import { onOpenAudioFile } from '@renderer/utils/ipc'
import { openAudioFiles } from '@renderer/store/localMusic'

export default () => {
  let isInited = false

  const handleFiles = async(files: string[]) => {
    if (!files?.length) { return }
    try {
      await openAudioFiles(files)
    } catch (err) {
      console.error('打开本地音频文件失败', err)
    }
  }

  // 运行时监听（应用已打开时双击文件）
  const removeListener = onOpenAudioFile(({ params: files }) => {
    if (!isInited) { return }
    void handleFiles(files)
  })

  onBeforeUnmount(() => {
    removeListener()
  })

  // 冷启动处理（在 initData 完成后调用）
  return async(envParams: LX.EnvParams) => {
    if (envParams.openFiles?.length) {
      await handleFiles(envParams.openFiles)
    }
    isInited = true
  }
}
