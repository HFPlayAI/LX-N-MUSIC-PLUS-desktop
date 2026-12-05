/**
 * LX-N: 从音源文件夹生成内置音源脚本资源 src/renderer/core/builtInApis/scripts.ts
 *
 * 用法：node build-config/gen-builtin-apis.js <音源文件夹> [版本标记 vN]
 * 例：  node build-config/gen-builtin-apis.js "C:/Users/baiba/Desktop/优质" v3
 *
 * 每个音源文件的 @name 作为导入名，文件全文作为 script。
 * 换音源后必须提升版本标记（BUILT_IN_USER_APIS_VERSION），否则已安装用户不会重新导入。
 */
const fs = require('fs')
const path = require('path')

const folder = process.argv[2]
const versionTag = process.argv[3] || 'v3'
if (!folder || !fs.existsSync(folder)) {
  console.error('用法: node build-config/gen-builtin-apis.js <音源文件夹> [版本标记]')
  console.error('文件夹不存在:', folder)
  process.exit(1)
}

const files = fs.readdirSync(folder).filter(f => f.toLowerCase().endsWith('.js')).sort()
if (!files.length) {
  console.error('文件夹内没有 .js 音源文件')
  process.exit(1)
}

const entries = []
for (const file of files) {
  const full = path.join(folder, file)
  const script = fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '')
  const m = script.match(/@name\s+([^\r\n*]+)/)
  const name = (m ? m[1] : path.basename(file, '.js')).trim()
  if (!name) throw new Error(`无法提取 @name: ${file}`)
  entries.push({ name, script, sourceFile: file })
  console.log(`  ${file} -> @name=${name} (${script.length} 字符)`)
}

// 检查重名
const names = entries.map(e => e.name)
if (new Set(names).size !== names.length) {
  console.error('检测到重名 @name，请修正音源文件:', names.filter((n, i) => names.indexOf(n) !== i))
  process.exit(1)
}

const out = `// 本文件由脚本自动生成：内置音源脚本资源（来源：用户提供的优质音源包）
// 共 ${entries.length} 个源；同名旧源由 builtInApis/index.ts 的迁移逻辑删除后重新导入
// 请勿手动编辑；更新音源后需同步提升 BUILT_IN_USER_APIS_VERSION

export interface BuiltInUserApi {
  name: string
  script: string
}

export const BUILT_IN_USER_APIS_VERSION = '${versionTag}'

export const BUILT_IN_USER_APIS: BuiltInUserApi[] = [
${entries.map(e => `  // 来源文件: ${e.sourceFile}\n  ${JSON.stringify({ name: e.name, script: e.script })}`).join(',\n')}
]
`

const outPath = path.join(__dirname, '..', 'src', 'renderer', 'core', 'builtInApis', 'scripts.ts')
fs.writeFileSync(outPath, out, 'utf8')
console.log(`\n已生成: ${outPath}`)
console.log(`音源数: ${entries.length}，版本标记: ${versionTag}，文件大小: ${Buffer.byteLength(out)} 字节`)
