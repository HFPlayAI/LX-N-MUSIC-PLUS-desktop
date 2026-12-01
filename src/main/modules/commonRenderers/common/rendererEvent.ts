import { mainHandle, mainOn } from '@common/mainIpc'
import { CMMON_EVENT_NAME } from '@common/ipcNames'
import { getFonts } from '@main/utils/fontManage'
import { setAsDefaultPlayer, removeDefaultPlayer } from '@main/utils/setDefaultPlayer'

// 公共操作事件（公共，只注册一次）
export default () => {
  mainHandle<LX.AppSetting>(CMMON_EVENT_NAME.get_app_setting, async() => {
    return global.lx.appSetting
  })
  mainHandle<Partial<LX.AppSetting>>(CMMON_EVENT_NAME.set_app_setting, async({ params: config }) => {
    global.lx.event_app.update_config(config)
  })

  mainHandle<LX.EnvParams>(CMMON_EVENT_NAME.get_env_params, async() => {
    return global.envParams
  })

  mainOn(CMMON_EVENT_NAME.clear_env_params_deeplink, () => {
    global.envParams.deeplink = null
  })

  mainHandle<string[]>(CMMON_EVENT_NAME.get_system_fonts, async() => {
    return getFonts()
  })

  // LX-N: 设为默认音频播放器（勾选注册关联，取消删除关联）
  mainHandle<boolean, boolean>(CMMON_EVENT_NAME.set_default_player, async({ params: enable }) => {
    return enable ? setAsDefaultPlayer() : removeDefaultPlayer()
  })
}

