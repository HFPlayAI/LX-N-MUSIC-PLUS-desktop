// 内置音源自动导入（PC 版移植自 LX-N 安卓版）
//
// 首次启动把 8 个社区优质源导入到 PC 的自定义源列表（user_api.json），
// 用版本标记控制「版本变化才重新导入」，不覆盖用户手动导入的同名以外源。
import { getUserApiList, importUserApi, removeUserApi, getAppKvData, saveAppKvData } from '@renderer/utils/ipc'
import { userApi } from '@renderer/store'
import { appSetting, updateSetting } from '@renderer/store/setting'
import { DATA_KEYS } from '@common/constants'
import { BUILT_IN_USER_APIS, BUILT_IN_USER_APIS_VERSION } from './scripts'

/** 默认启用的内置源（@name） */
const DEFAULT_API_NAME = '安妮独家音源'

/** v1 内置的 22 个源名；升级到 v2 时按名字精确删除，避免失效源残留 */
const OLD_BUILT_IN_NAMES = [
  'HYWmusic_公益版',
  '𝖧౿ᥣᥣ𝗈 Ԝ𝗈𝗋ᥣᑯ',
  'gdstudio音乐源',
  'lx-玉宁熙-Pro',
  '星澜聚合音源 (StellarWave)',
  '全豆要[聚合音源]',
  '回避聚合 (HuiBi Aggregate)',
  '墨澜聚合音源',
  '屿溪-终章',
  '幻音音源',
  '念心音源',
  '收集の聚合接口(LX版)',
  '星海音乐源',
  '溯音音源',
  '稳定版音源 v1.0.3',
  '统一音乐源',
  '聚合API接口 (CF)',
  '👖裤佬SVIP音源(二改整合版)',
  '西瓜聚合源',
  '长青SVIP音源(二改修复版)',
  '长青SVIP音源',
  '非常刀',
]

/** 拉取最新源列表并同步到 store */
const refreshList = async() => {
  try {
    userApi.list = await getUserApiList()
  } catch (err) {
    console.warn('[built-in user api] get list failed:', err)
  }
}

/**
 * 内置音源导入（幂等）+ 旧源清理迁移。
 * 返回建议使用的默认源 id；调用方需遵守「用户已手动选过源时优先用用户的选择」。
 * 必须在 setUserApi 之前 await，否则源还没写入 user_api.json，切换会静默失败。
 */
export const importBuiltInUserApis = async(): Promise<string | null> => {
  try {
    await refreshList()
    const version = await getAppKvData<string>(DATA_KEYS.builtInUserApisImported)
    if (version !== BUILT_IN_USER_APIS_VERSION) {
      // 旧内置源 + 本次要替换的同名源，一起删掉再重新导入
      const names = new Set([...OLD_BUILT_IN_NAMES, ...BUILT_IN_USER_APIS.map(api => api.name)])
      const removeIds = userApi.list.filter(api => names.has(api.name)).map(api => api.id)
      if (removeIds.length) {
        const list = await removeUserApi(removeIds)
        userApi.list = list
        // 当前选中的源若被删除，清空设置，避免稍后 setUserApi 传入不存在的 id
        if (removeIds.includes(appSetting['common.apiSource'])) {
          updateSetting({ 'common.apiSource': '' })
        }
      }

      let importedCount = 0
      for (const api of BUILT_IN_USER_APIS) {
        try {
          const res = await importUserApi(api.script)
          userApi.list = res.apiList
          importedCount++
        } catch (err) {
          console.warn('[built-in user api] import failed:', api.name, err)
        }
      }

      saveAppKvData(DATA_KEYS.builtInUserApisImported, BUILT_IN_USER_APIS_VERSION)
      if (importedCount) console.log(`[built-in user api] imported ${importedCount} sources`)
    }

    return userApi.list.find(api => api.name === DEFAULT_API_NAME)?.id ?? null
  } catch (err) {
    console.warn('[built-in user api] import error:', err)
    return null
  }
}
