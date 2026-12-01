# 主进程

主进程持有数据库连接、加密逻辑与会话密钥，渲染进程通过 IPC 间接访问，**不**直接读写磁盘或解密密码。

## 服务层

### vaultService (`src/main/services/vaultService.ts`)

保险库生命周期与条目 CRUD 的核心。

| 职责 | 说明 |
|------|------|
| `setupVault` | 首次创建：写入 master salt/hash 到 `app_settings` |
| `unlockVault` | 校验主密码 → `deriveSessionKey` → `unlockSession` |
| `lockVault` | `lockSession()`，清除内存密钥 |
| `resetVault` | 删除库文件并重建 |
| 条目 CRUD | 列表/创建/更新/删除/收藏/touch；密码字段加解密 |
| 导入导出 | `importEntries` / 配合 handlers 的 `dataExport` |

解锁后所有条目密码经 `encryptSecret` / `decryptSecret`（`vaultCrypto.ts`）与会话密钥处理。

### sessionService (`src/main/services/sessionService.ts`)

进程内单例，保存 `sessionKey: Buffer | null`。

- `isUnlocked()` — handlers 中 `ensureUnlocked()` 的门禁
- `getSessionKey()` — vaultService 加解密时使用
- **锁定即清零** — 不持久化会话密钥

### emailBackupService (`src/main/services/emailBackupService.ts`)

- SMTP 授权码以会话密钥加密后保存在 `app_settings.email_backup_settings`；普通设置读取只返回 `hasPassword`。
- `getEmailBackupPassword` 仅在保险库解锁时解密返回已保存授权码，由 `email-backup:get-password` IPC 按用户显式的显隐操作调用（v1.53.1）；锁定状态拒绝读取。
- `testEmailConnection` 用 Nodemailer `verify()` 测试 SMTP；`sendBackupNow` 生成 AES-256 密码 ZIP 并发送邮件。

### recoveryService (`src/main/services/recoveryService.ts`)

恢复密钥（20 位 Base32 风格字符，格式 `XXXX-XXXX-…`）。

| 函数 | 行为 |
|------|------|
| `createRecoveryKey` | 生成密钥；scrypt 存 hash；用恢复密钥 wrap 当前 sessionKey |
| `verifyRecoveryKey` | 锁定态可用，校验格式与 hash |
| `resetMasterPasswordWithRecovery` | 验证恢复密钥 → unwrap sessionKey → 更新主密码 hash → 重新 wrap |
| `regenerateRecoveryKey` | 需主密码 + 已解锁 |
| `clearRecoveryKeyData` | 清除 recovery 相关 settings |

设计细节见 [design/recovery-flow.md](../../design/recovery-flow.md)。

### categoryService (`src/main/services/categoryService.ts`)

- 自定义分类 CRUD、`sort_order`
- `sidebar_category_order` — JSON 数组存于 `app_settings`，含 `all` / `favorite` 伪项
- 删除分类前检查 `entryCount`

### settingsService (`src/main/services/settingsService.ts`)

读写 `SecuritySettings`（**开机自动启动**、自动锁定、剪贴板自动清除、**剪切板历史**（**v1.32.0**，含 **v1.33.0** `clipboardHistoryLimit`、**v1.34.0** `clipboardQuickMode`）、关闭行为、快捷条与主窗口全局快捷键、**便签管理快捷键**、**快捷条显示条数**（**v1.26.0**）、**浏览器自动填充**（v1.57.0 增加全局填充模式及凭据读取时的模式校验；v1.58.0 空密码条目不触发自动填充）、**自动更新开关**（**v1.44.0**）等）。界面分区见 **设置 → 安全 / 邮箱备份 / 剪切板 / 便签 / 浏览器 / 悬浮条 / 回收站 / 版本更新**。各字段仍存于 `app_settings` 独立键（见 [database-schema.md](./database-schema.md)）。

### updateService（**v1.44.0**）

`src/main/services/updateService.ts` 封装 `electron-updater`，仅在正式打包环境连接 GitHub Releases `Tianyu201809/pwd-book`。自动更新开启时启动后检查一次、每 6 小时检查一次并后台下载正式版本；关闭后停止自动检查和下载，但保留设置页手动检查、下载与重启安装。更新状态通过 `update:*` IPC 通道和 `update:status-changed` 事件同步到“版本更新”栏目。

### browserBridgeService / browserMatchService / nativeHostRegistryService（v1.6.0）

浏览器扩展经 Native Host 访问保险库，详见 [browser-autofill.md](./browser-autofill.md)。

| 模块 | 职责 |
|------|------|
| `browserBridgeService` | `127.0.0.1` TCP 桥接、`native-bridge.json`、处理 `matchLogins` / `getCredential` |
| `browserMatchService` | 按页面 URL hostname 匹配条目（`urlMatch.ts`） |
| `nativeHostRegistryService` | 设置页一键注册：写 `%APPDATA%\pwd-book\native-host\com.pwdbook.app.json` + Chrome/Edge 注册表 |

生命周期：`main/index.ts` 启动时 `syncBrowserBridge()`；`before-quit` 时 `destroyBrowserBridge()`。

### quickBarRecentService (`src/main/services/quickBarRecentService.ts`)

快捷条「最近打开」专用列表（`quick_bar_recent_ids`），与条目 `last_used_at` 分离。详见 [quickbar-and-shortcuts.md](./quickbar-and-shortcuts.md)。

### quickBar / mainWindowShortcut

- `src/main/quickBar.ts` — 快捷条窗口；快捷键默认 `Alt+Shift+P`（**v1.43.0** 读 `quickBarAccelerator`）
- `src/main/mainWindowShortcut.ts` — 主窗口快捷键默认 `Alt+Shift+M`，调用 `showFromTray()`
- `src/main/shortcutRegistration.ts` — **v1.43.0** `settings:update` 时重注册四组快捷键，占用则回滚并抛 `SHORTCUT_IN_USE`

### clipboardWindow（**v1.32.0**）

`src/main/clipboardWindow.ts` — 剪切板历史独立小窗口。详见 [clipboard-history.md](./clipboard-history.md)。

| 函数 / 行为 | 说明 |
|-------------|------|
| `showClipboardWindow` / `toggleClipboardWindow` | 已解锁且已开启剪切板历史则显示/切换 760×680 无边框置顶窗；未解锁改 `showFromTray()`；功能关闭则拦截并提示去设置 |
| `hideClipboardWindow` / `hideClipboardWindowOnLock` | 隐藏；锁定时由 `vault:lock` 调用 |
| `destroyClipboardWindow` | `before-quit` 销毁窗口并重置固定状态 |
| `registerClipboardWindowShortcut` | 注册 `clipboardAccelerator`（默认 `Alt+Shift+O`）；启动时直接调用，`settings:update` 经 `reregisterGlobalShortcuts` |
| `registerClipboardWindowIpc` | `clipboard-window:show` / `hide` / `get-pinned` / `toggle-pinned`；主题同步 |

未固定时失焦（点到其他程序或其它窗口）会收起；固定后失焦保持可见。关闭也可用 Esc、关闭按钮或再次按下当前剪切板快捷键。**v1.34.0** 默认未固定。**v1.43.0** 托盘「打开剪切板」同样走 `showClipboardWindow()`。

### noteService / noteWindows（**v1.38.0**）

`src/main/services/noteService.ts` 与 `src/main/noteWindows.ts` — 加密便签与窗口生命周期。**v1.39.0** `registerNotesManagerShortcut()` 按 `notesManagerShortcutEnabled` 注册快捷键（默认 `Alt+Shift+N`，**v1.43.0** 可改）。桌面窗最小化走 `window-minimize`（非主窗口 `win.minimize()`）；锁定恢复包含已最小化的窗。详见 [sticky-notes.md](./sticky-notes.md)。

| 函数 / 行为 | 说明 |
|-------------|------|
| `listNotes` / `createNote` / `updateNote` | 解锁后加解密 CRUD；搜索含拼音 |
| `deleteNote` / `restoreNote` / `permanentlyDeleteNote` | 软删除、恢复、彻底删除 |
| `createNoteBook` / `updateNoteBook` / `deleteNoteBook` | 默认本不可删；删除须移走或一并回收便签 |
| `openNotesManager` | 唯一管理窗；未解锁拒绝 |
| `openNoteWindow` / `hideNoteWindow` | 每条便签最多一个桌面窗；关闭只隐藏 |
| `hideNoteWindowsOnLock` | `vault:lock` 先 flush 再隐藏 |
| `restoreNoteWindowsAfterUnlock` | 恢复锁定前可见集合或 `is_desktop_visible` |

### detailWindow（v1.14.0）

`src/main/detailWindow.ts` — 条目详情独立小窗口。

| 函数 / 行为 | 说明 |
|-------------|------|
| `openDetailWindow(entryId)` | 创建/显示无边框小窗口（默认 480×720，最小 400×520），加载 `detail.html`；须已解锁 |
| `closeDetailWindow` | 关闭小窗口 |
| `hideDetailWindowOnLock` | 锁定时由 handlers 调用，关闭小窗口 |
| `notifyDetailWindowThemeSync` | 主窗口换肤后向小窗口广播 `theme:changed` |
| `registerDetailWindowIpc` | 注册 open/close/ready/select-entry/always-on-top IPC；`vault-data:notify-changed` 广播至其它窗口 |

小窗口 `setAlwaysOnTop` 经 `detail-window:toggle-always-on-top` / `detail-window:get-always-on-top` 暴露（**v1.20.0** 起主窗与小窗统一改用 `window:toggle-always-on-top` / `window:get-always-on-top`，按 sender 窗口操作）。

### autoLock（v1.8.0）

`src/main/autoLock.ts` — 当 `auto_lock_minutes === -1`（跟随系统锁屏）且保险库已解锁时：

1. 监听 `powerMonitor` 的 `lock-screen` 事件
2. 调用 `lockVault()` 清除内存会话密钥
3. 向主窗口发送 `session:system-lock`（`IPC_EVENTS.systemLockScreen`），由渲染进程 `useAutoLock` 切换至锁定页

在 `main/index.ts` 的 `app.whenReady()` 中调用 `registerSystemAutoLock()`。

### launchAtLogin（v1.21.0；**v1.23.0** Windows 修复）

`src/main/launchAtLogin.ts` — 系统登录后自动启动。

| 函数 / 行为 | 说明 |
|-------------|------|
| `isLaunchAtLoginAvailable()` | `app.isPackaged && !isScreenshotMode()`；供设置页禁用开关与提示文案 |
| `syncLaunchAtLogin(enabled)` | **Windows**：`reg.exe` 写入/删除 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`，值为带引号的 `process.execPath`；**其他平台**：`app.setLoginItemSettings({ openAtLogin, path: process.execPath })` |
| `formatWindowsLoginCommand(exePath)` | 为含空格路径加引号；路径含 `"` 时抛错（单元测试见 `launchAtLogin.test.ts`） |
| 触发时机 | `app.whenReady()` 读取 `getSecuritySettings().launchAtLoginEnabled`；`settings:update` 变更该字段时同步 |

设置项：`SecuritySettings.launchAtLoginEnabled`，持久化键 `launch_at_login_enabled`（默认 `false`）。IPC：`launch-at-login:available`。

### attachmentService / attachmentSyncService（v1.22.0）

| 模块 | 职责 |
|------|------|
| `attachmentService.ts` | 附件 CRUD；AES 加密写入 `{userData}/attachments/{id}.enc`；单文件 ≤ 5 MB、每条条目 ≤ 10 个；打开/另存为经临时解密文件 |
| `attachmentSyncService.ts` | 同步目录内 `attachments/*.pwdattach` 与 bundle 元数据对齐；pull/push 缺失附件；删除 tombstone 合并 |

限制常量：`MAX_ATTACHMENT_BYTES`、`MAX_ATTACHMENTS_PER_ENTRY`（`attachmentService.ts`）。

### 同步服务（v1.9.0 Wi-Fi / v1.19.0 文件夹）

Wi-Fi 详见 [wifi-sync.md](./wifi-sync.md)；文件夹详见 [folder-sync.md](./folder-sync.md)。

| 模块 | 职责 |
|------|------|
| `syncBundleService` | 构建 `SyncBundle`、加密封包、revision / deviceId 状态 |
| `syncMergeService` | 解密远端 bundle → `mergeSyncBundles` → 本地重加密落库 |
| `wifiSyncService` | HTTPS WebDAV Server、mDNS、配对信息、vault 变更 debounce 发布 |
| `syncClientService` | mDNS 发现、pull-merge-push、配对 JSON 同步 |
| `folderSyncService` | **v1.19.0** 用户目录读写 `vault.pwdbook`、连接/断开、解锁与变更时 merge-write |

解锁时：若 `wifi_sync_settings.serverEnabled` → `restoreWifiSyncServerIfNeeded()`；若 `folder_sync_settings.enabled` → `restoreFolderSyncOnUnlock()`。`database.ts` 持久化后调用 `notifyVaultChangedForSync()` 与 `notifyVaultChangedForFolderSync()`。

## 加密模块 (`src/main/crypto/vaultCrypto.ts`)

| 函数 | 算法/说明 |
|------|-----------|
| `hashMasterPassword` / `verifyMasterPassword` | scrypt → 64 字节 hex |
| `deriveSessionKey` | scrypt → 32 字节 AES 密钥 |
| `encryptSecret` / `decryptSecret` | AES-256-GCM；payload = IV(12) + tag(16) + ciphertext |
| `generatePassword` | 本地随机密码生成（UI 调用） |
| `deriveSyncTransportKey` | 跨设备一致的同步传输密钥（v1.9.0） |

### syncBundleCrypto (`src/main/crypto/syncBundleCrypto.ts`)

SyncBundle 整包 AES-256-GCM；魔数 `PBKS`，版本字节 `1`。

## 数据库层 (`src/main/db/`)

### database.ts

- 启动时 `initSqlJs`，WASM 路径：`node_modules/sql.js/dist`
- **v1.23.0** 损坏检测：读取 `pwdbook.db` 后校验 SQLite 文件头（`SQLite format 3\0`）；无效则 `rename` 为 `pwdbook.db.corrupt-{ISO-timestamp}`，创建空内存库；`consumeQuarantinedDatabasePath()` 供 `main/index.ts` 弹窗提示
- 建表：`app_settings`、`password_entries`
- `seedAndMigrateCategories` — 默认分类种子与 legacy 迁移
- `migrateEntryDisplayIcon` — 运行时 `ALTER TABLE` 添加 `display_icon`
- 每次写操作后 `persistDatabase()` 刷盘

### helpers.ts

- `getSetting` / `setSetting` — KV 访问
- `readEntryRows` — 查询条目行并映射字段

### categories.ts

内置分类 ID（如 `cat-work`）与迁移逻辑。

## IPC 处理器 (`src/main/ipc/handlers.ts`)

- `wrap()` — 统一 catch 并抛出中文 `Error.message`
- `ensureUnlocked()` — 敏感操作门禁
- `copySecret()` — 写剪贴板 + 可选定时清除（读 `settingsService`）

完整通道列表见 [ipc-and-data-flow.md](./ipc-and-data-flow.md)。

## 主进程窗口 (`src/main/index.ts`)

- 无边框窗口（`frame: false`），配合 `TitleBar.vue`
- `contextIsolation: true`，`nodeIntegration: false`
- 额外 `ipcMain.on`：`window-minimize/maximize/close`、`theme-set-native`
- **v1.20.0** `ipcMain.handle`：`window:get-always-on-top`、`window:toggle-always-on-top`（`BrowserWindow.fromWebContents(event.sender)`）
- **v1.23.0** `ipcMain.handle`：`window:get-maximized`；主窗口 `maximize` / `unmaximize` 广播 `window:maximize-changed`；`initDatabase` 后若存在隔离路径则 `dialog.showMessageBox`；`whenReady().catch` 显示启动失败对话框后 `app.quit()`

### tray.ts（**v1.23.0** 设置入口）

- `rebuildTrayMenu()` — 菜单项：显示主窗口、快捷搜索（若启用）、**设置**、退出；文案来自 `shared/trayLabels.ts`（随 `ui_locale` 切换）
- `openSettingsFromTray()` — `showFromTray()` 后向主窗口发送 `tray:open-settings`；渲染进程 `useAppState.openSettingsFromTray()` 处理（已解锁 → `navigateTo('settings')`；锁定 → `pendingScreenAfterUnlock = 'settings'`）
- **v1.46.0 托盘图标** — `resolveTrayIconPath()` 依次尝试 `icon.ico` → `icon.png`（packaged 走 `process.resourcesPath`，开发态走 `process.cwd()` / `__dirname`）；`buildTrayImage()` 按平台缩放，macOS 18px、Windows / Linux 16px，不再把 1024px 原图直接交给系统
- **退出**：`requestQuit()` / `before-quit` 均会 `markQuitting()`，避免 macOS Cmd+Q、Dock「退出」时被 `handleWindowClose` 的 `preventDefault` 取消
