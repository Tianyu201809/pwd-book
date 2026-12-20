# 快捷搜索条与全局快捷键

本文档说明悬浮快捷搜索条（Quick Bar）、「最近打开」列表、全局快捷键的实现与调试要点。

**v1.26.0**：启动优先级为本地程序 → 打开网址 → 无目标时 `quickbar:focus-entry` 定位主窗口；`quickBarRecentLimit`（5–20）同时约束最近打开与搜索结果；结果区固定高度滚动；`before-quit` / `markQuitting` 保证 macOS 可退出。

**v1.43.0**：便签、剪切板、悬浮窗、主窗口四组启动快捷键都可在对应设置页用 `ShortcutRecorder` 录制更换。校验在 `src/shared/globalAccelerator.ts`，重注册与占用回滚在 `src/main/shortcutRegistration.ts`。

**v1.59.0**：详情卡片标题栏新增「复制到剪贴板」。文本由 `formatEntryForClipboard` 生成，与主列表右键菜单一致，且不按密码的自动清除时限清空剪贴板。上下键导航把该按钮放在字段之前：打开详情仍先选中第一个字段，从第一个字段按 `↑` 选中按钮，`Enter` 复制整条。

**v1.60.0**：展开详情时先通过 `quickbar:set-detail-open` 把窗口加宽到 920px，再渲染详情并 `reportHeight()`。收起时先去掉详情并测高，再把窗口收回到 560px。这样条目较少时，不会在 560px 宽度下把详情字段挤窄折行，测出偏高后再留下底部空白。

## 模块一览

| 模块 | 路径 | 职责 |
|------|------|------|
| 快捷条窗口 | `src/main/quickBar.ts` | 置顶 BrowserWindow、显示/隐藏、快捷条全局快捷键 |
| 主窗口快捷键 | `src/main/mainWindowShortcut.ts` | 全局快捷键唤起主窗口 |
| 快捷键校验 | `src/shared/globalAccelerator.ts` | **v1.43.0** 规范化、主键修饰键、四槽冲突 |
| 重注册 | `src/main/shortcutRegistration.ts` | **v1.43.0** `settings:update` 后注册四组快捷键；占用则回滚被改字段 |
| 录制 UI | `src/components/ShortcutRecorder.vue` | 点击录制、Esc 取消、恢复默认、冲突提示 |
| 最近打开 | `src/main/services/quickBarRecentService.ts` | 快捷条专用最近列表（与 `last_used_at` 分离） |
| 快捷条 UI | `src/components/QuickBarApp.vue` | 搜索、最近打开、移除；Enter：程序 → 网址 → 定位主窗口；**v1.59.0** 详情卡片复制整条；**v1.60.0** 展开详情先加宽再测高 |
| 样式 | `src/assets/styles/quickbar.css` | 快捷条独立样式（含选中高亮） |
| 渲染入口 | `src/renderer/quickbar.html` + `quickbar.ts` | 独立 Vue 应用 |

设置项定义于 `SecuritySettings`（`src/shared/types.ts`），界面在 **设置 → 悬浮条**（`QuickBarSettingsPanel.vue`，**v1.33.0** 从安全页拆出）。**v1.43.0** 悬浮条页顺序：悬浮条开关、其下独立的「快捷键唤起主窗口」开关、策略条、**启动快捷键**（悬浮窗与主窗口各一块录制）、快捷条显示条数（悬浮条关闭时该段休眠）。便签与剪切板的录制分别在各自设置页。持久化键见 [database-schema.md](./database-schema.md#快捷条与快捷键)。

## 全局快捷键

| 功能 | 默认快捷键 | 开关 | 组合键设置 | 注册函数 |
|------|------------|------|------------|----------|
| 快捷搜索条 | `Alt+Shift+P` | `quickBarEnabled` | `quickBarAccelerator` | `registerQuickBarShortcut()` |
| 唤起主窗口 | `Alt+Shift+M` | `mainWindowShortcutEnabled` | `mainWindowShortcutAccelerator` | `registerMainWindowShortcut()` |
| 剪切板历史 | `Alt+Shift+O` | （始终注册） | `clipboardAccelerator`（**v1.43.0**） | `registerClipboardWindowShortcut()`（**v1.32.0**，见 [clipboard-history.md](./clipboard-history.md)） |
| 便签管理 | `Alt+Shift+N` | `notesManagerShortcutEnabled` | `notesManagerAccelerator`（**v1.43.0** 可改） | `registerNotesManagerShortcut()`（**v1.39.0**，设置 → 便签，见 [sticky-notes.md](./sticky-notes.md)） |

- 应用启动时（`src/main/index.ts`）分别注册；**设置更新**（`handlers.ts` → `settings:update`）经 `reregisterGlobalShortcuts()` 重新注册四组。
- 退出前（`before-quit`）统一 `unregister*`。
- **v1.43.0** `resolveAccelerators()`：组合键须含 Ctrl、Alt、Super 或 Command（仅 Shift 无效，`SHORTCUT_INVALID`）；四个槽位即使对应功能关闭也不能重复（`SHORTCUT_CONFLICT`）。修饰键顺序规范为 Command、Ctrl、Alt、Shift、Super。
- 本次改过的快捷键或开关若 `globalShortcut.register` 失败，回滚该字段（只改开关则回滚开关）并抛出 `SHORTCUT_IN_USE`。无关设置更新时，已有快捷键注册失败不抛错。
- 快捷条锁定时：`showQuickBar()` 会改为 `showFromTray()` 引导解锁。
- 主窗口快捷键：始终 `showFromTray()`（还原最小化、显示并聚焦）。开关与录制分开：开关在悬浮条开关正下方，录制在「启动快捷键」。
- 托盘（**v1.43.0**）顺序见 `trayMenuActions()`：显示主窗口、快捷搜索（仅悬浮条开启）、打开剪切板、打开便签、设置、退出。文案在 `src/shared/trayLabels.ts`。

## 「最近打开」数据模型

快捷条的「最近打开」**不是**主列表按 `last_used_at` 排序的前 5 条，而是独立维护的 ID 列表。

### 存储

- **键**：`app_settings.quick_bar_recent_ids`
- **值**：JSON 字符串数组，最多 `quickBarRecentLimit`（默认 5，最大 20）个条目 id，**顺序即展示顺序**（索引 0 为最近）。
- **条数设置**：`app_settings.quick_bar_recent_limit`

### 写入时机

| 操作 | 函数 | 行为 |
|------|------|------|
| 打开条目（本地程序 / 网站定位） | `touchEntry()` → `recordQuickBarRecentEntry()` | 插入队首，去重，截断至当前 `quickBarRecentLimit` |
| 快捷条内手动移除 | `removeQuickBarRecentEntry()` | 从数组删除该 id |
| 首次迁移（无存储键） | `seedQuickBarRecentIfEmpty()` | 从 `last_used_at` 非空条目取前 N 条 id 写入 |
| 调低条数上限 | `truncateQuickBarRecentToLimit()` | 按新上限截断已存 ID |

### 读取

`quickbar:list-recent` → `resolveQuickBarRecentEntries(listEntries())`：

1. 若 **从未写入** `quick_bar_recent_ids` → 按 `last_used_at` 种子迁移一次；
2. 若 **已有存储**（含空数组 `[]`）→ 直接使用，**不再**从历史补位；
3. 过滤已删除条目 id，必要时写回 prune 后的列表。

### 与主界面「最近使用」的关系

- 主列表排序字段 `last_used_at` 仍在 `touchEntry` 时更新，**不受**快捷条移除影响。
- 快捷条移除仅改 `quick_bar_recent_ids`，不清除 `last_used_at`。

### 搜索匹配（v1.7.0）

快捷条与主列表共用 `entryMatchesSearch()`（`src/shared/entrySearch.ts`）与 `textMatchesQuery()`（`src/shared/searchMatch.ts`）：

- 字段：标题、用户名、网址、分类名、标签。
- 除原文子串外，纯字母数字查询可匹配中文的**拼音首字母**（依赖 `pinyin-pro`）。
- 主列表搜索高亮仅对原文子串生效（`SearchHighlightText.vue`）。

## 用户可见行为

1. **最多 N 条**最近打开（`quickBarRecentLimit`，默认 5，范围 5–20）；分类子菜单（主列表右键「移动到」）同样最多展示 5 条，超出滚动。
2. **手动移除**后列表减 1（例如 5→4），**不会**被数据库中其他 `last_used_at` 条目自动补位。
3. **再次打开**任意条目（主窗口或快捷条）后，该条目加入最近打开；满 N 条时挤掉最旧的一项。
4. **全部移除**后列表为空，保持为空，直到用户再次打开条目。
5. **结果列表**固定 `max-height`（约 7 行）并可滚动；窗口高度不再随条目无限增高。
6. **搜索结果**与「最近打开」共用同一条数上限 N。

## IPC 与 preload

| 通道 | 类型 | 说明 |
|------|------|------|
| `quickbar:list-recent` | invoke | 返回 `PasswordEntry[]`（已解析顺序） |
| `quickbar:remove-recent` | invoke | 移除 id，返回更新后的列表 |
| `quickbar:hide` / `quickbar:show` | send | 隐藏/显示快捷条 |
| `quickbar:show-main` | send | 显示主窗口（锁定态引导） |
| `quickbar:focus-entry` | send / 事件 | 快捷条 → 主进程显示主窗口，再广播至主窗口渲染进程定位条目 |
| `quickbar:resize` | send | 动态高度 |
| `quickbar:set-detail-open` | invoke | **v1.60.0** 展开时加宽到 920px，收起时回到 560px；渲染进程等待完成后再测高 |
| `quickbar:shown` | 事件 | 快捷条显示时通知渲染进程刷新 |

`entries:touch` 在更新 `last_used_at` 的同时调用 `recordQuickBarRecentEntry`。

## 调试说明（Systematic Debugging 摘要）

### 问题：移除最近打开后又被填回 5 条

**根因（Phase 1）**：早期实现用 `getRecentOpenedEntries()`（按 `last_used_at` 取前 5）渲染最近列表；移除时清除 `last_used_at`，但库内仍有其他带 `last_used_at` 的条目，下次刷新又凑满 5 条。

**架构修正**：独立 `quick_bar_recent_ids`；移除只改该列表。

**回归（Phase 1）**：改为独立列表后，`seedQuickBarRecentIfEmpty()` 仍用「数组长度为 0」判断，把用户**主动清空**的 `[]` 与**未初始化**混淆，再次触发种子迁移。

**最终修复**：用 `hasQuickBarRecentStore()` 判断 `getSetting('quick_bar_recent_ids') != null`；仅无存储键时才种子迁移。

### 问题：「移动到」子菜单定位/跳动

**根因**：子菜单 `position: absolute; top: 0` 无视口检测；重复 `openMoveSubmenu` 触发两步定位（先重置 `top` 再 `nextTick` 调整）导致鼠标移入时上跳。

**修复**：`position: fixed` + 视口空间计算；已打开时不再重新定位。

### 排查清单

1. 读 `app_settings` 中 `quick_bar_recent_ids` 实际值（`[]` vs 未设置 vs 有 id）。
2. 确认调用链是 `removeQuickBarRecentEntry` 还是误用 `clearEntryLastUsed`（已废弃）。
3. 快捷条刷新：`onQuickBarShown` → `refreshEntries()` → `listQuickBarRecent()`。
4. 全局快捷键：设置里改组合键失败会回滚并提示占用（`SHORTCUT_IN_USE`）。启动时注册失败仍不打断启动，检查是否与系统或其他应用占用同一 accelerator。四个功能之间的重复在保存前就会被 `SHORTCUT_CONFLICT` 拒绝。

## 相关 UI 文件

- 列表右键菜单定位：`src/components/PasswordList.vue`（`contextMenuRef` + 视口 clamp）
- 「移动到」子菜单：`src/components/EntryListMenu.vue`（fixed 定位、最多 5 项滚动）
- 弹出卡片背景：`--bg-popover`（`global.css` + `animal-skin.css`）
