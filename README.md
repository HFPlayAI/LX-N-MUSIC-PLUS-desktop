# LX-N Music Plus (Desktop)

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/1.jpg" width="440"></td>
    <td align="center"><img src="docs/screenshots/2.jpg" width="440"></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/3.jpg" width="440"></td>
    <td align="center"><img src="docs/screenshots/4.jpg" width="440"></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/5.jpg" width="440"></td>
    <td align="center"><img src="docs/screenshots/6.jpg" width="440"></td>
  </tr>
</table>

Windows 桌面音乐播放器。基于上游 [dlvkz/lx-music-plus](https://github.com/dlvkz/lx-music-plus) 深度定制优化，功能上与原版 [lyswhut/lx-music-desktop（洛雪音乐助手）](https://github.com/lyswhut/lx-music-desktop) 保持兼容。

本仓库的默认设置为发布者调校后的配置，安装或解压后启动即为推荐状态，无需逐项设置。

## 与上游 / 原版的关系

| 项目 | 说明 |
|---|---|
| [lyswhut/lx-music-desktop](https://github.com/lyswhut/lx-music-desktop) | 原版洛雪音乐助手，本项目的功能基线 |
| [dlvkz/lx-music-plus](https://github.com/dlvkz/lx-music-plus) | 上游增强版，本项目的直接代码来源 |
| **本仓库（LX-N Music Plus）** | 在上游基础上移植 LX-N 安卓端的多项能力，并针对国内使用与列表观感做系统改造 |

## 功能
- 深度重写美观界面UI，
- 首页 来自网易云平台的图表、播放列表、专辑和艺人，以及每日推荐和无限电台，在未登录情况下根据软件日常听歌喜欢推荐
- 更多来源，包含组合搜索、艺术家和专辑页面
- 图表来自多个平台，混合在一起
- 导入您从其他音乐应用或 CSV 文件中导入您的音乐库
- 收听统计, 一个播放队列，显示正在播放的内容来源，并在重启后恢复
- 桌面：一个可调整大小的窗口，可根据其大小缩放界面。


## 本版本相较上游的增强

### 1. 音源与播放

- **多路探活 + 4 路竞速换源**：三态探活（ok / suspect / dead）、Range 探活、健康分、连续失败指数退避冷却；播放失败时竞速从其他源取链，全灭再回退原串行逻辑
- **合并优质源**：设置页内一键生成，按平台实测选取最优源，内嵌多个源脚本、单文件隔离运行
- **首播加速**：电台首次启动跳过最慢的相似歌曲匹配链路，用本地熟悉歌曲快速起播，发现类歌曲后台异步补齐队列
- **播放模式简化**：三种模式点击直接轮转

### 2. 网易云账号体系

- 扫码 / 网页 / 手动 Cookie 登录，多账号管理
- 我的网易云页面：每日推荐、风格化推荐、推荐歌单、关注歌手、收藏专辑
- **首页联动**：有 Cookie 时每日推荐取账号真实 30 首、私人电台切换为「私人雷达」并可点进歌单详情；无 Cookie 时自动回退本地推荐与本地电台
- **网盘歌曲 Cookie 解析**：用户 Cookie 取链，含 noCopyrightRcmd 防误播
- 网易云红心按钮、评论等能力

### 3. 搜索体验

- 移除境外站点（YouTube / SoundCloud / Bandcamp / KHInsider）搜索链路，解决搜索卡在「列表加载中」的问题；只保留网易云、QQ、酷我、酷狗四平台
- 音源标签栏在歌曲 / 歌单 / 歌手 / 专辑四个标签页全部显示，切换音源即时生效
- 移除首页、排行榜、音乐库中的境外平台与咪咕内容

### 4. 本地音乐

- 完整本地音乐页面：目录扫描、增删改同步、分组浏览（歌手 / 专辑 / 文件夹）、文件大小显示
- 双击音频文件即加入本地列表并自动播放：新歌置顶第一位，已有歌曲定位到所在行
- 「设为默认播放器」：一键写入当前用户注册表文件关联，支持 mp3 / flac / m4a / wav 等 14 种音频格式；应用名正确显示为 LX Music+，取消勾选即清理关联
- 从磁盘删除改用**回收站**，可恢复；列表批量选择、全选、批量操作

### 5. 界面与细节

- 黑胶唱片封面样式，旋转速度调校为 24 秒一圈
- 桌面歌词默认值对齐 LX-N：竖长条窗口、当前行放大、播放行蓝色高亮
- 大量返回导航、滚动位置保持、布局对齐、按钮位置修正
- 移除后台自动更新检查、强迫症设置标签、Last.fm 标签页、单曲电台等冗余入口

## 内置音源

内置 8 个社区优质源，首次启动自动导入到自定义源列表。项目内不附带任何用户私有 Cookie 或个人数据。

## 下载

前往 [Releases](../../releases) 获取：

- **安装包**（setup x64）：常规安装
- **绿色包**（7z x64）：解压即用，免安装

两个包使用同一套默认设置。

## Build

```bash
npm install
npm run pack          # Windows x64 installer (build/)
```

## License

The interface of LX Music+ desktop includes code ported from [Any Listen](https://github.com/any-listen/any-listen),
so this app is licensed under the same terms: the **GNU Affero General Public License v3.0 with additional
terms that prohibit commercial use**, see [LICENSE](LICENSE). The code of LX Music it is based on is also available
under the Apache License 2.0, see [LICENSE-LX-Music](LICENSE-LX-Music).

本项目为个人定制版本，基于上述开源项目二次开发，仅供学习交流使用。音乐版权归各平台及版权方所有，请遵守当地法律法规。
