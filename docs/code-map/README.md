# PwdBook Code Map

本目录是 PwdBook 的架构与代码导航文档，供贡献者与 AI 助手快速定位模块职责与数据流。

**当前版本：v1.60.0**（`package.json`）— 动物森友会主题下拉选项完整显示；条目较少时展开悬浮窗详情，窗口高度与内容对齐。v1.59.0 — 悬浮窗详情卡片可复制整条条目，格式与列表右键「复制到剪贴板」相同；上下键可选中该按钮后回车复制。v1.58.0 — 新增和编辑条目时密码可留空；空密码条目不会在打开网页时自动填充，但仍可手动选择填充，浏览器扩展升级至 1.3.0。v1.57.0（`package.json`）— 浏览器设置新增全局自动 / 手动填充；手动模式只在点击填充后写入，桌面端在读取凭据前校验最新模式，已打开页面也受保护，扩展升级至 1.2.0。v1.56.0 动物森友会主题的快捷条规则下拉菜单不再被卡片裁切；经典主题使用系统微软雅黑且移除远程字体请求。v1.55.0 工具箱、管理、回收站与设置位于最左侧竖向工具栏，工具箱/管理在上，回收站/设置在底。v1.54.0 浏览器自动填充仅在条目完整地址匹配时自动填充；同主机的其他条目作为手动候选。v1.53.1 邮箱备份眼睛按钮按需从主进程取回已保存授权码，仅在保险库解锁时可读；隐藏时清理界面临时明文。v1.53.0 增加按分类选择导出条目、侧栏和详情栏折叠过渡、邮箱备份独立设置分区与 SMTP 自动保存。v1.52.0 一台电脑可维护多个本地账号，每个账号是独立主密码的保险库；数据在 `accounts/{accountId}/`，名单与本机设置在 `machine.json`。锁定页用圆形头像表示当前账号，点击头像切换。v1.50.0 主列表排序支持正序与倒序；剪切板小窗按 Tab 不再抢走回车，快捷模式在定位条目后仍能复制并关闭；勾选标签不再自动选中条目或打开详情。v1.49.1 修复浏览器扩展在登录表单「已存在于 DOM、仅靠切换 `style`/`class` 显隐」的页面上不显示填充条、不自动填充的问题（扩展版本 1.1.1）；`localStorage` 不可用的页面不再中断填充。v1.49.0 浏览器扩展弹窗可快捷添加当前网页：预填标题和网址，补充分类、用户名、密码、备注后写入保险库。v1.46.2 修复管理窗新建便签：工具栏「+」不再把点击事件当成便签本 ID。v1.46.0 产品图标全量替换（桌面快捷方式 / 任务栏与窗口 / 系统托盘 / 安装与卸载程序 / macOS 与 Linux 打包图标 / 应用内品牌标识 / 浏览器扩展），图标母版改为 `icon/source.png`，托盘图标按平台尺寸缩放。v1.45.0 CSV / Excel 导出前可预览并选择条目，默认全选；JSON 保持完整备份。v1.44.0 加入 GitHub Releases 自动更新与版本更新设置；四组全局快捷键可录制更换；托盘可打开剪切板和便签；桌面窗可最小化；便签本右键可新建。

## 文档索引

| 文档 | 内容 |
|------|------|
| [overview.md](./overview.md) | Executive summary、三层进程模型、技术栈 |
| [main-process.md](./main-process.md) | 主进程：服务层、加密、数据库 |
| [renderer-ui.md](./renderer-ui.md) | 渲染进程：组件树、composables、状态 |
| [ipc-and-data-flow.md](./ipc-and-data-flow.md) | IPC 通道表、解锁/保存/恢复流程图 |
| [database-schema.md](./database-schema.md) | SQLite 表结构与 `app_settings` 键 |
| [quickbar-and-shortcuts.md](./quickbar-and-shortcuts.md) | 快捷搜索条、最近打开、全局快捷键与调试（**v1.26.0** 条数可配 / 定位主窗口 / 滚动；**v1.43.0** 四组启动快捷键可改；**v1.60.0** 展开详情后先加宽再测高） |
| [clipboard-history.md](./clipboard-history.md) | **v1.32.0** 剪切板历史；**v1.33.0** 独立设置模块、条数上限、使用向导；**v1.34.0** 默认不固定、快捷模式；**v1.42.0** 条目标题；**v1.43.0** 快捷键可改、托盘入口；**v1.50.0** Tab 不再打断回车复制 |
| [sticky-notes.md](./sticky-notes.md) | **v1.38.0** 轻量便签；**v1.39.0** 管理窗快捷键；**v1.40.0** 分栏调宽与右键移动；**v1.41.0** 复制全部内容；**v1.42.0** 回收站预览布局；**v1.43.0** 桌面窗最小化、便签本右键新建、快捷键可改；**v1.46.2** 工具栏新建不再把点击事件送进 IPC |
| [browser-autofill.md](./browser-autofill.md) | **v1.6.0** 浏览器扩展、Native Host、桥接协议、注册与安全（**v1.49.1** 重扫触发修复；**v1.49.0** 弹窗快捷添加；**v1.17.0** 安装向导与填充修复；**v1.15.0** 填充条拖拽/收起） |
| [wifi-sync.md](./wifi-sync.md) | **v1.9.0** Wi-Fi 局域网同步、SyncBundle、合并与 IPC |
| [folder-sync.md](./folder-sync.md) | **v1.19.0** 文件夹同步（Enpass 式）、Sync Hub、目录 merge-write |
| [product-tour.md](./product-tour.md) | **v1.24.0** 产品引导；**v1.25.0** 侧栏/列表锚点；**v1.33.0** 对齐新设置分区 |

## 相关文档

- 产品设计：[design/recovery-flow.md](../../design/recovery-flow.md)
- 用户指南：[README.md](../../README.md)
- 版本日志：[CHANGELOG.md](../../CHANGELOG.md)
- 贡献流程：[CONTRIBUTING.md](../../CONTRIBUTING.md)
- Native Host 模板说明：[native-host/README.md](../../native-host/README.md)

## 快速定位

| 我想… | 从这里开始 |
|-------|-------------|
| 改 IPC 或校验逻辑 | `src/main/ipc/handlers.ts` |
| 改加密/主密码 | `src/main/crypto/vaultCrypto.ts`、`vaultService.ts` |
| 改恢复密钥流程 | `recoveryService.ts`、`LockScreen.vue`、`recovery/*` |
| 改 UI 状态与保存 | `useAppState.ts`、`PasswordDetail.vue` |
| 改分类/侧边栏 | `categoryService.ts`、`VaultSidebar.vue` |
| 改图标选择 / 字母图标 / 彩色徽章 | `shared/categoryIcons.ts`、`shared/navIconStyles.ts`、`IconPickerModal.vue`、`IconBadge.vue`、`CategoryIconView.vue` |
| 改预设品牌图标 / 网址匹配 | `shared/presetIcons.ts`、`shared/presetIconAssets.ts`、`src/assets/preset-icons/`、`IconPickerModal.vue`、`PasswordDetail.vue`（**v1.30.0**） |
| 改邮箱备份入口 / 返回导航 | `SettingsView.vue`、`EmailBackupView.vue`、`useAppState.ts`（`openEmailBackup`） |
| 改快捷条 / 最近打开 / 全局快捷键 | [quickbar-and-shortcuts.md](./quickbar-and-shortcuts.md)、`quickBarRecentService.ts`、`QuickBarApp.vue`、`QuickBarSettingsPanel.vue` |
| 改剪切板历史 / 小窗口 / 系统同步 | [clipboard-history.md](./clipboard-history.md)、`main/clipboardWindow.ts`、`ClipboardWindowApp.vue`、`ClipboardSettingsPanel.vue`、`clipboard/ClipboardGuideModal.vue` |
| 改便签 / 便签本 / 桌面窗 | [sticky-notes.md](./sticky-notes.md)、`main/noteWindows.ts`、`noteService.ts`、`notes/NotesManagerApp.vue`、`NotesSettingsPanel.vue`、`notes/NoteEditor.vue`、`notes/NoteBlockEditor.vue`、`notes/StickyNoteApp.vue` |
| 改浏览器填充 / 扩展 / 注册 | [browser-autofill.md](./browser-autofill.md)、`browserBridgeService.ts`、`nativeHostRegistryService.ts`、`extension/` |
| 改浏览器扩展安装向导 | `BrowserSettingsPanel.vue`、`BrowserExtensionGuideModal.vue`、`BrowserExtensionGuideVisual.vue`、`browserLaunchService.ts` |
| 改浏览器填充条 UI（拖拽/收起） | `extension/content.js`、`extension/content.css`（`pwdbook-ui-x` / `pwdbook-ui-y` / `pwdbook-ui-collapsed`） |
| 改面板折叠钮 / 调宽边缘 | `PanelEdge.vue`、`VaultSidebar.vue`、`PasswordDetail.vue`；`--panel-edge-width`（`tokens.css`）；**v1.20.0** 常驻分割线、Pointer Capture 调宽 |
| 改主窗口 / 小窗口置顶 | `TitleBar.vue`；`window:get-always-on-top` / `window:toggle-always-on-top`（`main/index.ts`） |
| 改分类拖拽排序 | `VaultSidebar.vue`（`DRAG_ACTIVATION_PX`、`reorderSidebarCategories`） |
| 改分类切换 / 选中条目逻辑 | `useAppState.ts`（`selectCategory` 清空 `selectedEntryId`；`selectedEntry` 不再回退首条）、`VaultSidebar.vue`（`onItemPointerDown` 立即 `selectCategory`） |
| 改 ESLint / 代码风格 | `eslint.config.mjs`；`npm run lint` / `lint:fix` |
| 改回收站 / 软删除 | `trashService.ts`、`TrashView.vue`、`TrashSettingsPanel.vue`、`VaultSidebar.vue`；`password_entries.deleted_at` |
| 改搜索 / 拼音首字母 | `shared/searchMatch.ts`、`shared/entrySearch.ts`、`SearchHighlightText.vue` |
| 改自动锁定 / 系统锁屏 | `useAutoLock.ts`、`main/autoLock.ts`、`SettingsView.vue`；`AUTO_LOCK_FOLLOW_SYSTEM`（`-1`） |
| 改开机自动启动 | `main/launchAtLogin.ts`、`settingsService.ts`、`SettingsView.vue`；`launch_at_login_enabled`（**v1.21.0**；**v1.23.0** Windows `reg.exe` Run 项加引号、`launch-at-login:available`） |
| 改条目附件 | `attachmentService.ts`、`attachmentSyncService.ts`、`PasswordDetail.vue`；`entry_attachments` 表；`attachments:*` IPC（**v1.22.0**） |
| 改自定义字段 | `shared/customFields.ts`、`PasswordDetail.vue`、`importNormalize.ts`；`password_entries.custom_fields`（**v1.22.0**） |
| 改列表布局 | `PasswordList.vue`、`useAppState.ts`；`pwdbook-entry-list-layout`（**v1.22.0**） |
| 改 TOTP / 密码健康 / 标签筛选 | `shared/totp.ts`、`shared/passwordHealth.ts`、`PasswordDetail.vue`、`PasswordHealthView.vue`、`TagFilterPanel.vue`、`VaultSidebar.vue`、`useAppState.ts` |
| 改邮箱备份 SMTP 密码 UX | `EmailBackupView.vue`（`smtpPasswordModel`、显隐按钮）、`email-backup:get-password` IPC（v1.53.1） |
| 改经典输入框布局 | `components/ui/UiInput.vue`（`ui-input-classic-wrap` 承载 class/style） |
| 改详情小窗口 / 置顶 / 主窗同步 | `main/detailWindow.ts`、`DetailWindowApp.vue`、`renderer/detail.ts`、`TitleBar.vue`（`detail-window`）、`useAppState.ts`（`openDetachedDetail`、`detachedDetailOpen`）；**v1.20.0** 主窗亦用 `getWindowAlwaysOnTop` |
| 改侧栏收缩 | `VaultSidebar.vue`（`pwdbook-sidebar-collapsed`） |
| 改 Wi-Fi 同步 / 合并 | [wifi-sync.md](./wifi-sync.md)、`wifiSyncService.ts`、`syncMergeService.ts`、`shared/syncMerge.ts` |
| 改文件夹同步 / Sync Hub | [folder-sync.md](./folder-sync.md)、`folderSyncService.ts`、`SyncHubView.vue`、`FolderSyncView.vue` |
| 改 Wi-Fi 同步冲突 UI | `WifiSyncView.vue`、`FolderSyncView.vue`、`sync/SyncConflictModal.vue`、`shared/syncMerge.ts` |
| 改托盘文案 / 语言 / 打开剪切板与便签 | `shared/trayLabels.ts`、`main/tray.ts`；`app_settings.ui_locale`（**v1.43.0** 菜单含「打开剪切板」「打开便签」） |
| 改全局快捷键录制 | `shared/globalAccelerator.ts`、`main/shortcutRegistration.ts`、`ShortcutRecorder.vue`（**v1.43.0**） |
| 改托盘打开设置 | `main/tray.ts`（`openSettingsFromTray`）、`useAppState.ts`（`openSettingsFromTray`、`pendingScreenAfterUnlock`）、`App.vue`；`tray:open-settings`（**v1.23.0**） |
| 改数据库损坏隔离 | `main/db/database.ts`（`isValidSqliteFile`、`quarantineCorruptDatabaseFile`）、`main/index.ts` 启动弹窗（**v1.23.0**） |
| 改标题栏 / 最大化按钮 | `TitleBar.vue`、`tokens.css`（`--titlebar-*`）；`window:get-maximized` / `window:maximize-changed`（**v1.23.0**） |
| 改产品引导 / 引导中心 | [product-tour.md](./product-tour.md)、`useProductTour.ts`、`productTourCatalog.ts`、`ProductTourOverlay.vue`、`ProductTourHubModal.vue`；各组件 `data-tour` 锚点 |
| 改类型定义 | `src/shared/types.ts`、`src/shared/syncTypes.ts`、`src/shared/browserBridgeProtocol.ts` |
