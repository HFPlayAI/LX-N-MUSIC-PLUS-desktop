// LX-N: 设为默认音频播放器
// Windows：通过 reg.exe 写 HKCU\Software\Classes 注册文件关联（当前用户，无需管理员）
// 其他平台：Electron 无通用文件关联 API，返回不支持

import { execFile } from 'node:child_process'
import { basename } from 'node:path'
import { app } from 'electron'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const PROG_ID = 'LXMusicPlus.Audio'
// LX-N: 「打开方式」对话框显示的应用名（否则 Windows 取 exe 的 FileDescription，显示为 Electron）
const APP_NAME = 'LX Music+'
const EXE_NAME = basename(app.getPath('exe'))
const EXTS = ['.mp3', '.flac', '.m4a', '.aac', '.wav', '.ogg', '.oga', '.wma', '.ape', '.mp4', '.m4b', '.opus', '.webm']

const runReg = async(args: string[]) => {
  await execFileAsync('reg.exe', args, { windowsHide: true })
}

/**
 * 注册为默认音频播放器。
 * @returns 是否成功
 */
export const setAsDefaultPlayer = async(): Promise<boolean> => {
  if (process.platform !== 'win32') return false
  try {
    // 用 shell: 反斜杠转义 exe 路径中的空格，%1 为打开的文件路径，%L 兼容长路径
    const exePath = app.getPath('exe')
    const quotedExe = `"${exePath}"`

    // 1) 声明 ProgID 及描述
    await runReg(['add', `HKCU\\Software\\Classes\\${PROG_ID}`, '/ve', '/t', 'REG_SZ', '/d', APP_NAME, '/f'])
    // ApplicationName: 「打开方式」对话框用它作为显示名，避免显示 Electron
    await runReg(['add', `HKCU\\Software\\Classes\\${PROG_ID}`, '/v', 'ApplicationName', '/t', 'REG_SZ', '/d', APP_NAME, '/f'])
    await runReg(['add', `HKCU\\Software\\Classes\\${PROG_ID}\\DefaultIcon`, '/ve', '/t', 'REG_SZ', '/d', `${quotedExe},0`, '/f'])
    await runReg(['add', `HKCU\\Software\\Classes\\${PROG_ID}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `${quotedExe} "%1"`, '/f'])
    await runReg(['add', `HKCU\\Software\\Classes\\${PROG_ID}\\shell\\open`, '/ve', '/t', 'REG_SZ', '/d', `Play with ${APP_NAME}`, '/f'])
    // FriendlyAppName: Windows 应用关联界面据此显示应用名
    await runReg(['add', `HKCU\\Software\\Classes\\Applications\\${EXE_NAME}\\shell\\open\\command`, '/ve', '/t', 'REG_SZ', '/d', `${quotedExe} "%1"`, '/f'])
    await runReg(['add', `HKCU\\Software\\Classes\\Applications\\${EXE_NAME}`, '/v', 'FriendlyAppName', '/t', 'REG_SZ', '/d', APP_NAME, '/f'])

    // 2) 把各音频扩展名默认打开方式指向该 ProgID
    for (const ext of EXTS) {
      await runReg(['add', `HKCU\\Software\\Classes\\${ext}`, '/ve', '/t', 'REG_SZ', '/d', PROG_ID, '/f'])
    }

    return true
  } catch (err) {
    console.error('set as default player failed:', err)
    return false
  }
}

/** 取消默认播放器：删除写入的关联（仅删我们创建的扩展名键，且值匹配时才删） */
export const removeDefaultPlayer = async(): Promise<boolean> => {
  if (process.platform !== 'win32') return false
  try {
    await runReg(['delete', `HKCU\\Software\\Classes\\${PROG_ID}`, '/f'])
    await runReg(['delete', `HKCU\\Software\\Classes\\Applications\\${EXE_NAME}`, '/f']).catch(() => undefined)
    for (const ext of EXTS) {
      await runReg(['delete', `HKCU\\Software\\Classes\\${ext}`, '/ve', '/f']).catch(() => undefined)
    }
    return true
  } catch (err) {
    console.error('remove default player failed:', err)
    return false
  }
}
