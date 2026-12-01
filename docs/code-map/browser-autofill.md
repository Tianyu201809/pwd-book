# 浏览器自动填充（v1.6.0）

Chrome / Edge 扩展 + Native Messaging Host + 主进程本地桥接。全程本机通信，无业务出站。

## 组件与目录

| 组件 | 路径 | 职责 |
|------|------|------|
| 浏览器扩展 | [`extension/`](../../extension/) | MV3：检测登录表单、填充 UI、`connectNative('com.pwdbook.app')` |
| Native Host | [`native-host/`](../../native-host/) | Chrome 子进程：stdio ↔ `127.0.0.1` 桥接（`index.mjs` + `pwdbook-native-host.cmd`） |
| 桥接服务 | [`browserBridgeService.ts`](../../src/main/services/browserBridgeService.ts) | `127.0.0.1` TCP，校验 token / 解锁 / URL |
| URL 匹配 | [`browserMatchService.ts`](../../src/main/services/browserMatchService.ts) | 按页面 hostname 提供候选，并标记完整页面地址是否匹配 |
| 注册 | [`nativeHostRegistryService.ts`](../../src/main/services/nativeHostRegistryService.ts) | 写清单 + Windows 注册表 / macOS NativeMessagingHosts（v1.12.0） |
| 扩展管理页 | [`browserLaunchService.ts`](../../src/main/services/browserLaunchService.ts) | **v1.17.0** 检测 Chrome/Edge，复制 `chrome://extensions` 或 `edge://extensions` 到剪贴板 |
| 安装向导 UI | [`BrowserExtensionGuideModal.vue`](../../src/components/browser/BrowserExtensionGuideModal.vue) | **v1.17.0** 6 步引导 + 示意图 |
| 协议类型 | [`browserBridgeProtocol.ts`](../../src/shared/browserBridgeProtocol.ts) | Bridge 请求/响应、注册状态 |
| URL 工具 | [`urlMatch.ts`](../../src/shared/urlMatch.ts) | `entryUrlMatchesPage`、`entryUrlExactlyMatchesPage`、`normalizeUrl` |

打包：`package.json` → `extraResources` 复制 `native-host/`、`extension/`；NSIS 见 [`deps/installer.nsh`](../../deps/installer.nsh)。

## 端到端数据流

```mermaid
sequenceDiagram
  participant Page as 网页表单
  participant CS as extension/content.js
  participant BG as extension/background.js
  participant NH as native-host/index.mjs
  participant Bridge as browserBridgeService
  participant Vault as vaultService

  Page->>CS: 检测到 password 输入框
  CS->>BG: matchLogins / getCredential
  BG->>NH: Native Messaging stdin
  NH->>Bridge: TCP + native-bridge.json token
  Bridge->>Vault: 解密 / 匹配 hostname
  Vault-->>Bridge: 候选或明文凭据
  Bridge-->>NH: JSON 行
  NH-->>BG: Native Messaging stdout
  BG-->>CS: 填充用户名/密码
```

## 主进程桥接（browserBridgeService）

- **启动**：`syncBrowserBridge()` — `app.whenReady` 与 `settings:update` 在 `browserFillEnabled === true` 时调用。
- **监听**：`127.0.0.1` 随机端口；写入 [`native-bridge.json`](../../src/main/services/browserBridgeService.ts)（路径：`{userData}/native-bridge.json`，并镜像一份到 `%APPDATA%/PwdBook/` 兼容旧 Host）。
- **配对**：`bridgeToken`（UUID）；每条 TCP 请求 JSON 须带相同 `token`。
- **动作**（[`browserBridgeProtocol.ts`](../../src/shared/browserBridgeProtocol.ts)）：

| action | 需解锁 | 说明 |
|--------|--------|------|
| `ping` | 否 | 版本探测 |
| `status` | 否 | `{ unlocked, entryCount }` |
| `matchLogins` | 是 | `{ pageUrl }` → `[{ id, title, username, exactPageMatch, hasPassword }]`，按 hostname 提供候选，不含密码明文；`hasPassword` 只表示密码是否非空；`exactPageMatch` 比较完整页面地址 |
| `getCredential` | 是 | `{ entryId, pageUrl }` → 校验 hostname 后返回密码；`touchEntry` |
| `listCategories` | 是 | **v1.49.0** `{ categories: [{ id, name }] }`，供弹窗快捷添加 |
| `createEntry` | 是 | **v1.49.0** `{ entry: { title, url, username, password, note, categoryId } }` → `{ id, title }`；密码可为空（v1.58.0）；成功后 `notifyVaultDataChanged()` |

- **断连**：socket `ECONNRESET` / `EPIPE` 已处理，避免拖垮主进程。

## Native Host（native-host/）

| 文件 | 说明 |
|------|------|
| `pwdbook-native-host.cmd` | **Windows**：Chrome 注册表 `path` 指向的入口，执行 `node index.mjs` |
| `pwdbook-native-host.sh` | **macOS**（v1.12.0）：Chrome Native Messaging `path` 指向的 shell 入口 |
| `index.mjs` | 读 4 字节长度 + JSON（Chrome 协议）→ 连 Bridge → 写回响应。**转发请求时显式重建字段**（`action` / `pageUrl` / `entryId` / `entry`）；Bridge 新增请求字段时必须同步此白名单，否则字段会被丢弃 |
| `com.pwdbook.app.json` | **仓库内仅为模板**（`REPLACE_EXTENSION_ID`），勿直接给浏览器用 |

**运行时有效清单**（注册后，用户目录副本）：

```
# Windows
%APPDATA%\pwd-book\native-host\com.pwdbook.app.json

# macOS
~/Library/Application Support/pwd-book/native-host/com.pwdbook.app.json
```

**浏览器侧注册位置**：

- **Windows** — 注册表（当前用户）：
  - `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pwdbook.app`
  - `HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.pwdbook.app`
- **macOS**（v1.12.0）— 写入各浏览器 `NativeMessagingHosts` 目录：
  - `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.pwdbook.app.json`
  - `~/Library/Application Support/Microsoft Edge/NativeMessagingHosts/com.pwdbook.app.json`
  - `~/Library/Application Support/Chromium/NativeMessagingHosts/com.pwdbook.app.json`

## 扩展（extension/）

| 文件 | 说明 |
|------|------|
| `manifest.json` | MV3；`nativeMessaging`、`activeTab`、`tabs`、`content_scripts`；**v1.46.0** 增加 `icons` 与 `action.default_icon`；**v1.49.0** 扩展版本 1.1.0，增加 `tabs` 以读取当前页标题和网址；**v1.49.1** 扩展版本 1.1.1，修复表单靠改 `style` 显示时无填充条；**v1.57.0** 扩展版本 1.2.0 支持手动填充；**v1.58.0** 扩展版本 1.3.0 跳过空密码自动填充 |
| `icons/` | 扩展工具栏与弹窗图标 16 / 32 / 48 / 128（**v1.46.0**，与桌面应用同一套图标资源） |
| `background.js` | `connectNative('com.pwdbook.app')` 转发 |
| `content.js` | 检测表单、PwdBook 填充条、自定义账号下拉（避免原生 select 触发 MutationObserver 重建）；**v1.15.0** 填充条拖拽与收起；**v1.17.0** `isVisibleFillInput`、受控输入框 `value` setter；**v1.49.1** 属性变更重扫、`localStorage` 容错读写；按全局填充模式控制自动填入与账号切换行为；空密码条目仍显示但不会触发自动填充（v1.58.0） |
| `content.css` | 填充条布局与交互样式（**v1.15.0** 收起态、拖拽光标） |
| `popup.js` | 连接状态（已连接 / 锁定 / BRIDGE_NOT_RUNNING 等）；**v1.49.0** 快捷添加卡片 |
| `popup.html` / `popup.css` | 弹窗页头品牌标识（**v1.46.0** 由内联 SVG 改为 `icons/icon-48.png`，显示 24px）；**v1.49.0** 快捷添加入口与表单卡片 |
| `pwdbook-theme.css` | 与经典主题一致的配色变量 |

**扩展 ID**：未打包扩展从**固定目录路径**加载时 ID 稳定；与 `allowed_origins` 必须一致。

### 填充条 UI（v1.15.0）

[`content.js`](../../extension/content.js) 在检测到 `input[type=password]` 且桥接返回匹配条目时，向页面注入 `#pwdbook-fill-root` 固定定位条（默认右上角）。

| 交互 | 说明 |
|------|------|
| **拖拽** | 按住标题栏（`.pwdbook-header`，含品牌图标与标题）拖动；松手后写入 `localStorage` 键 `pwdbook-ui-x` / `pwdbook-ui-y`；位置限制在视口内 |
| **收起** | 标题栏右侧按钮（`.pwdbook-collapse-btn`）切换 `is-collapsed`；收起后隐藏标题文字与填充操作区，仅保留图标与展开按钮 |
| **持久化** | 同站点 `localStorage`：`pwdbook-ui-collapsed`（`'1'` / `'0'`）；重建 UI（如匹配条目变化）时 `applyUiPreferences` 恢复状态。**v1.49.1** 起经 `storageGet` / `storageSet` 容错读写，存储不可用（沙箱 / opaque origin）时仅跳过偏好，不影响填充 |
| **自动填充** | v1.54.0 起仅当条目完整地址（协议、主机、路径、查询参数和哈希路由）与当前页面一致时自动填充；v1.58.0 起还要求密码非空。空密码条目仍列在填充条中供手动选择。哈希路由变化会重建填充条并重新判断 |
| **切换账号** | 自动模式下，选中另一条目后立刻填充；手动模式下只更新选中账号 |
| **手动模式** | 仍显示匹配账号和填充条；首次匹配与切换账号不写入表单，点击「填充」才读取凭据并填入 |
| **模式切换** | 模式全局保存。桌面端在读取凭据前检查当前模式，因此切换后也能保护已打开页面。手动模式只接受带 `fillTrigger: explicit` 的请求，旧扩展需要更新并刷新已打开的页面 |
| **填充按钮** | 保留为补救：自动填失败或密码框晚出现时可再点；成功后条留在页面 |
| **手动模式** | 仍显示匹配账号和填充条；首次匹配与切换账号不写入表单，点击「填充」才读取凭据并填入 |
| **模式切换** | 模式全局保存。桌面端在读取凭据前检查当前模式，因此切换后也能保护已打开页面。手动模式只接受带 `fillTrigger: explicit` 的请求，旧扩展需要重新加载新版并刷新已打开的页面 |

样式见 [`content.css`](../../extension/content.css)（`.pwdbook-header`、`.is-collapsed`、`.is-dragging`）。修改 content script 后须在 `chrome://extensions` **重新加载** 扩展。

## 设置与注册（渲染进程）

[`BrowserSettingsPanel.vue`](../../src/components/BrowserSettingsPanel.vue)（**设置 → 浏览器**，**v1.33.0** 从安全页拆出）：

- 开关 `browserFillEnabled` → `settingsService` + `syncBrowserBridge()`
- **填充方式**（v1.57.0）：自动 / 手动全局切换，保存于账号设置；手动模式保留填充条与账号选择，只在点击「填充」时写入。桥接在返回凭据前按当前设置校验，旧标签页也不能因旧模式数据触发自动填充。浏览器扩展需更新至 1.3.0，以支持空密码条目跳过自动填充。
- **「安装向导」**（**v1.17.0**）→ `BrowserExtensionGuideModal`：6 步（开启开关 → 安装扩展 → 复制 ID → 注册 Host → 重启浏览器 → 解锁使用）；步骤 4 要求 `nativeHostInfo.registered` 才可下一步；`BrowserExtensionGuideVisual` 提供每步示意图。
- 扩展 ID 输入 + **「注册到 Chrome / Edge」** → IPC `browser:register-native-host`
- **「打开扩展管理页」** → IPC `shell:open-extensions-page` → [`openBrowserExtensionsPage`](../../src/main/services/browserLaunchService.ts)：Windows 下按已安装浏览器与默认浏览器选择 URL，**写入剪贴板**并返回 `{ copiedUrl }`；Toast 提示用户切换到浏览器粘贴。
- **「打开 resources 目录」** → IPC `shell:open-extension-dir` → [`openBundledExtensionDir`](../../src/main/services/nativeHostRegistryService.ts)：打包后打开安装目录的 `resources/`，开发时打开项目根目录。

命令行等价：`npm run register-native-host -- <扩展ID>`（[`scripts/register-native-host.mjs`](../../scripts/register-native-host.mjs)）。

### 填充字段检测（v1.17.0）

[`content.js`](../../extension/content.js)：

- `isVisibleFillInput` — 排除 `display:none`、`visibility:hidden`、`opacity:0`、零尺寸矩形。
- `fillInput` — 优先 `HTMLInputElement.prototype.value` setter，再 `dispatchEvent('input'/'change')`，兼容 React / Vue 受控组件。

### 重扫触发（v1.49.1）

`MutationObserver` 观察 `document.documentElement` 的 `childList` + `subtree` + `attributes`，`attributeFilter` 限定为 `style` / `class` / `hidden` / `type` / `disabled` / `readonly`；变更经 250ms 防抖后重扫（`scheduleScan`），自身填充条的节点与属性变更通过 `shouldIgnoreMutation` 忽略。

> **历史坑**：早期只观察 `childList`。登录表单若「已存在于 DOM、仅靠改内联 `style`/`class` 显示」（如 `showLoginOverlay()` 把 `#login-overlay` 的 `display:none` 改成 `flex`），不产生节点增删，观察者不触发 → 填充条永不出现。注册顺序为「先 `observe` 再首扫」，避免首扫 `await` 期间漏掉变更。

## IPC 通道

| 通道 | 说明 |
|------|------|
| `browser:bridge-status` | `BrowserBridgeStatus` |
| `browser:bridge-regenerate-token` | 重建 token + 端口 |
| `browser:native-host-info` | `NativeHostRegistrationInfo` |
| `browser:register-native-host` | 参数：扩展 ID 字符串 |
| `shell:open-extensions-page` | **v1.17.0** 复制 Chrome/Edge 扩展管理页 URL 到剪贴板（`openBrowserExtensionsPage`） |

## 数据库 / 设置键

| Key | 说明 |
|-----|------|
| `browser_fill_enabled` | 是否开启桥接（`SecuritySettings.browserFillEnabled`） |
| `browser_fill_mode` | 填充模式：`automatic` / `manual`；旧设置缺少此键时默认为 `automatic` |
| `browser_extension_id` | 上次注册使用的扩展 ID |

见 [database-schema.md](./database-schema.md)。

## URL 匹配规则

- 比较 **hostname**（`urlMatch.entryUrlMatchesPage`）。
- 条目 `url` 为空则不参与匹配。
- 多条命中按 `last_used_at` 降序；扩展 UI 供用户选择。

## 安全边界

| 层级 | 机制 |
|------|------|
| 网络 | 无云端；Bridge 仅 `127.0.0.1` |
| 解锁 | `matchLogins` / `getCredential` 需 `sessionKey` |
| 出密 | `getCredential` 校验 `entry.url` 与 `pageUrl` 同 hostname |
| 配对 | `native-bridge.json` 中的 `token` + Native Host 仅本机 |
| 扩展 | `allowed_origins` 仅允许指定 `chrome-extension://<id>/` |
| 日志 | 禁止打印 password |

## 用户操作摘要

1. 设置 → 浏览器：开启「浏览器自动填充」。
2. 加载 `extension/` 为已解压扩展，复制 ID。
3. 粘贴 ID → 注册 → **完全退出并重启浏览器**。
4. 保持 PwdBook 运行且已解锁，在登录页使用填充条。
5. **快捷添加（v1.49.0）**：点击扩展图标 → 快捷添加 → 核对预填的标题/网址，填写密码等 → 添加。改过 `extension/` 后在扩展管理页重新加载。

## 故障排查

| 现象 | 检查 |
|------|------|
| `BRIDGE_NOT_RUNNING` | PwdBook 是否运行、开关是否开启、`%APPDATA%\pwd-book\native-bridge.json` 是否存在 |
| 请先解锁 | 主窗口解锁保险库 |
| Native 连不上 | 是否用设置页注册、ID 是否与 `chrome://extensions` 一致、是否重启浏览器 |
| 无填充条 | 页面是否有 `type=password`、条目 url 域名是否一致（按 hostname 比较，端口/路径/协议不参与匹配） |
| 无填充条（表单后出现） | 表单若是「已存在于 DOM、仅靠改 `style`/`class` 显示」（如 `#login-overlay` 由 `display:none` 改成 `flex`），旧版只观察 `childList` 不会重扫；须用带 `attributes` 观察的 content.js，并在 `chrome://extensions` 重新加载扩展 |
| 有填充条但不自动填 | 查看控制台是否因 `localStorage` 抛异常中断（沙箱 / opaque origin）；已用 `storageGet` / `storageSet` 包裹 |
| 主进程 ECONNRESET | 已修复；确保使用 v1.6.0+ 桥接代码 |

## 相关文档

- 用户指南：[README.md — 浏览器扩展](../../README.md#浏览器扩展chrome--edge)
- Native Host 说明：[native-host/README.md](../../native-host/README.md)
