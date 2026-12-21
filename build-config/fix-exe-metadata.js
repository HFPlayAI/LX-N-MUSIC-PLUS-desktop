/**
 * LX-N: 修正绿色包 exe 的 Windows 版本资源元数据。
 *
 * 背景：绿色包的 LX-Music-Plus.exe 直接来自electron的原始 exe（时间戳 Nov 30），
 * 其 VersionInfo 全是 Electron 默认值（FileDescription=Electron / ProductName=Electron /
 * InternalName=electron.exe / CompanyName=GitHub, Inc.），导致任务管理器「进程」里
 * 显示成 “Electron (N)” 而不是软件名。
 *
 * 用 resedit + pe-library（项目已自带依赖）改写这些字符串，不需要 Visual Studio / rcedit。
 *
 * 用法：node build-config/fix-exe-metadata.js [exe路径]
 * 默认路径：build/win-unpacked/LX-Music-Plus.exe
 * 注意：改之前必须关闭正在运行的 LX-Music-Plus 进程，否则文件被占用会失败。
 */
const fs = require('fs')
const path = require('path')
const { NtExecutable, NtExecutableResource } = require('pe-library')
const ResEdit = require('resedit')

const APP_NAME = 'LX-N Music Plus'
const APP_VERSION = require('../package.json').version
const exePath = process.argv[2] || path.join(__dirname, '..', 'build', 'win-unpacked', 'LX-Music-Plus.exe')

if (!fs.existsSync(exePath)) {
  console.error('exe 不存在:', exePath)
  process.exit(1)
}

const data = fs.readFileSync(exePath)
// exe 未签名（绿色包），直接解析
const exe = NtExecutable.from(data)
const res = NtExecutableResource.from(exe)

const viList = ResEdit.Resource.VersionInfo.fromEntries(res.entries)
if (!viList.length) {
  console.error('exe 没有版本资源')
  process.exit(1)
}
const vi = viList[0]

// 更新固定版本信息（文件版本/产品版本）
const [maj, min, patch] = APP_VERSION.split('.').map(Number)
vi.setFileVersion(maj, min, patch, 0, 1033)
vi.setProductVersion(maj, min, patch, 0, 1033)

// 关键：任务管理器读 FileDescription 显示进程名
vi.setStringValues({ lang: 1033, codepage: 1200 }, {
  FileDescription: APP_NAME,
  ProductName: APP_NAME,
  InternalName: 'LX-Music-Plus.exe',
  OriginalFilename: 'LX-Music-Plus.exe',
  CompanyName: 'LX-N Music Plus',
  LegalCopyright: 'LX-N Music Plus',
  FileVersion: APP_VERSION,
  ProductVersion: APP_VERSION,
})

vi.outputToResourceEntries(res.entries)
res.outputResource(exe)
const newBinary = exe.generate()

// 备份原文件（仅在第一次），再写回
const bakPath = exePath + '.orig'
if (!fs.existsSync(bakPath)) fs.copyFileSync(exePath, bakPath)
fs.writeFileSync(exePath, Buffer.from(newBinary))

console.log('exe 版本资源已更新:', exePath)
console.log('  FileDescription =', APP_NAME)
console.log('  ProductName     =', APP_NAME)
console.log('  原文件备份       =', bakPath)
