import { ipcRenderer } from 'electron'
import { ERR_PREFIX } from '../shared/errors'
import type { BrowserBridgeStatus, NativeHostRegistrationInfo } from '../shared/browserBridgeProtocol'
import { IPC, IPC_EVENTS } from '../shared/types'

const QUICKBAR_CHANNELS = {
  hide: 'quickbar:hide',
  show: 'quickbar:show',
  showMain: 'quickbar:show-main',
  focusEntry: 'quickbar:focus-entry',
  resize: 'quickbar:resize',
  setDetailOpen: 'quickbar:set-detail-open',
} as const

const CLIPBOARD_WINDOW_CHANNELS = {
  hide: 'clipboard-window:hide',
  show: 'clipboard-window:show',
  getPinned: 'clipboard-window:get-pinned',
  togglePinned: 'clipboard-window:toggle-pinned',
  setBackground: 'clipboard-window:set-background',
} as const
import type {
  CategoryInput,
  ExportPayload,
  VaultImportPayload,
  ImportPreviewRequest,
  ImportPreviewResult,
  ImportCommitRequest,
  PasswordEntry,
  PasswordEntryInput,
  TrashedEntry,
  EntryAttachmentMeta,
  RecoveryCreateResult,
  RecoveryResetPayload,
  RecoveryVerifyResult,
  SecuritySettings,
  VaultCategory,
  VaultTag,
  TagInput,
  BootState,
  VaultSetupPayload,
  VaultStatus,
  VaultUnlockPayload,
  EmailBackupSettings,
  EmailBackupSettingsUpdate,
  EmailBackupSendPayload,
  NoteBook,
  NoteFilter,
  StickyNote,
  StickyNoteInput,
  UpdateStatus,
} from '../shared/types'
import type {
  SyncMergeResult,
  SyncStatus,
  WifiSyncClientPullPayload,
  WifiSyncDiscoveredServer,
  WifiSyncPairingInfo,
  WifiSyncServerStatus,
  WifiSyncSettings,
  FolderSyncSettings,
  FolderSyncStatus,
} from '../shared/syncTypes'

export type ThemeNativeMode = 'dark' | 'light' | 'system'

async function invoke<T>(channel: string, payload?: unknown): Promise<T> {
  try {
    return await ipcRenderer.invoke(channel, payload)
  } catch (error) {
    const message = error instanceof Error ? error.message : `${ERR_PREFIX}REQUEST_FAILED`
    const nested = message.match(/:\s*Error:\s*(.+)$/)
    const stripped =
      nested?.[1]?.trim() ??
      message.replace(/^Error invoking remote method '[^']+':\s*/i, '').trim()
    if (stripped.startsWith(ERR_PREFIX)) {
      throw new Error(stripped, { cause: error })
    }
    throw new Error(`${ERR_PREFIX}REQUEST_FAILED`, { cause: error })
  }
}

export const electronAPI = {
  isScreenshotMode: (): boolean => process.env.PWD_BOOK_SCREENSHOT === '1',
  minimize: (): void => ipcRenderer.send('window-minimize'),
  maximize: (): void => ipcRenderer.send('window-maximize'),
  close: (): void => ipcRenderer.send('window-close'),
  onClosePrompt: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on('window:prompt-close', listener)
    return () => ipcRenderer.removeListener('window:prompt-close', listener)
  },
  onAlreadyRunning: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on('app:already-running', listener)
    return () => ipcRenderer.removeListener('app:already-running', listener)
  },
  setNativeTheme: (mode: ThemeNativeMode): void => ipcRenderer.send('theme-set-native', mode),

  getVaultStatus: (): Promise<VaultStatus> => invoke(IPC.vaultStatus),
  setupVault: (payload: VaultSetupPayload): Promise<VaultStatus> => invoke(IPC.vaultSetup, payload),
  unlockVault: (payload: VaultUnlockPayload): Promise<VaultStatus> => invoke(IPC.vaultUnlock, payload),
  lockVault: (): Promise<VaultStatus> => invoke(IPC.vaultLock),
  resetVault: (): Promise<VaultStatus> => invoke(IPC.vaultReset),
  createAccount: (input: {
    name: string
    masterPassword: string
    confirmPassword: string
  }): Promise<BootState> => invoke(IPC.accountsCreate, input),
  selectAccount: (accountId: string): Promise<BootState> => invoke(IPC.accountsSelect, accountId),
  renameAccount: (name: string): Promise<BootState> => invoke(IPC.accountsRename, name),
  deleteAccount: (masterPassword: string): Promise<BootState> => invoke(IPC.accountsDelete, masterPassword),
  rebuildVault: (): Promise<BootState> => invoke(IPC.accountsRebuild),
  getBootState: (): Promise<BootState> => invoke(IPC.accountsBoot),

  getRecoveryStatus: (): Promise<{ configured: boolean }> => invoke(IPC.recoveryStatus),
  verifyRecoveryKey: (recoveryKey: string): Promise<RecoveryVerifyResult> =>
    invoke(IPC.recoveryVerify, recoveryKey),
  createRecoveryKey: (): Promise<RecoveryCreateResult> => invoke(IPC.recoveryCreate),
  resetMasterPasswordWithRecovery: (payload: RecoveryResetPayload): Promise<VaultStatus> =>
    invoke(IPC.recoveryResetMaster, payload),
  clearRecoveryKey: (): Promise<VaultStatus> => invoke(IPC.recoveryClear),
  regenerateRecoveryKey: (masterPassword: string): Promise<RecoveryCreateResult> =>
    invoke(IPC.recoveryRegenerate, masterPassword),

  listEntries: (): Promise<PasswordEntry[]> => invoke(IPC.entriesList),
  createEntry: (input: PasswordEntryInput): Promise<PasswordEntry> => invoke(IPC.entriesCreate, input),
  updateEntry: (id: string, input: PasswordEntryInput): Promise<PasswordEntry> =>
    invoke(IPC.entriesUpdate, { id, input }),
  deleteEntry: (id: string): Promise<void> => invoke(IPC.entriesDelete, id),
  listTrashedEntries: (): Promise<TrashedEntry[]> => invoke(IPC.trashList),
  restoreTrashEntry: (id: string): Promise<void> => invoke(IPC.trashRestore, id),
  restoreAllTrashEntries: (): Promise<number> => invoke(IPC.trashRestoreAll),
  permanentlyDeleteTrashEntry: (id: string): Promise<void> =>
    invoke(IPC.trashDeletePermanent, id),
  emptyTrash: (): Promise<number> => invoke(IPC.trashEmpty),
  toggleFavorite: (id: string): Promise<PasswordEntry> => invoke(IPC.entriesToggleFavorite, id),
  touchEntry: (id: string): Promise<void> => invoke(IPC.entriesTouch, id),
  listQuickBarRecent: (): Promise<PasswordEntry[]> => invoke(IPC.quickBarListRecent),
  removeQuickBarRecent: (id: string): Promise<PasswordEntry[]> =>
    invoke(IPC.quickBarRemoveRecent, id),

  listCategories: (): Promise<VaultCategory[]> => invoke(IPC.categoriesList),
  createCategory: (input: CategoryInput): Promise<VaultCategory> =>
    invoke(IPC.categoriesCreate, input),
  updateCategory: (id: string, input: CategoryInput): Promise<VaultCategory> =>
    invoke(IPC.categoriesUpdate, { id, input }),
  deleteCategory: (id: string): Promise<void> => invoke(IPC.categoriesDelete, id),
  reorderCategories: (categoryIds: string[]): Promise<VaultCategory[]> =>
    invoke(IPC.categoriesReorder, categoryIds),
  getSidebarCategoryOrder: (): Promise<string[]> => invoke(IPC.categoriesSidebarOrder),
  reorderSidebarCategories: (order: string[]): Promise<VaultCategory[]> =>
    invoke(IPC.categoriesReorderSidebar, order),

  listTags: (): Promise<VaultTag[]> => invoke(IPC.tagsList),
  createTag: (input: TagInput): Promise<VaultTag> => invoke(IPC.tagsCreate, input),
  updateTag: (oldName: string, input: TagInput): Promise<VaultTag> =>
    invoke(IPC.tagsUpdate, { oldName, input }),
  deleteTag: (name: string): Promise<void> => invoke(IPC.tagsDelete, name),

  getSettings: (): Promise<SecuritySettings> => invoke(IPC.settingsGet),
  updateSettings: (partial: Partial<SecuritySettings>): Promise<SecuritySettings> =>
    invoke(IPC.settingsUpdate, partial),
  getUpdateStatus: (): Promise<UpdateStatus> => invoke(IPC.updateGetStatus),
  checkForUpdates: (): Promise<UpdateStatus> => invoke(IPC.updateCheck),
  downloadUpdate: (): Promise<UpdateStatus> => invoke(IPC.updateDownload),
  installUpdate: (): Promise<void> => invoke(IPC.updateInstall),
  onUpdateStatusChanged: (handler: (status: UpdateStatus) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, next: UpdateStatus): void => handler(next)
    ipcRenderer.on(IPC_EVENTS.updateStatusChanged, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.updateStatusChanged, listener)
  },
  setUiLocale: (locale: 'zh-CN' | 'en'): Promise<'zh-CN' | 'en'> =>
    invoke(IPC.settingsSetUiLocale, locale),

  getBrowserBridgeStatus: (): Promise<BrowserBridgeStatus> => invoke(IPC.browserBridgeStatus),
  regenerateBrowserBridgeToken: (): Promise<BrowserBridgeStatus> =>
    invoke(IPC.browserBridgeRegenerateToken),
  getNativeHostRegistrationInfo: (): Promise<NativeHostRegistrationInfo> =>
    invoke(IPC.browserNativeHostInfo),
  registerNativeHost: (extensionId: string): Promise<NativeHostRegistrationInfo> =>
    invoke(IPC.browserRegisterNativeHost, extensionId),
  openExtensionsPage: (): Promise<{ copiedUrl: string }> => invoke(IPC.shellOpenExtensionsPage),
  openExtensionDir: (): Promise<void> => invoke(IPC.shellOpenExtensionDir),

  copySecret: (text: string, clearAfterMs?: number): Promise<void> =>
    invoke(IPC.clipboardCopy, { text, clearAfterMs }),
  readClipboardText: (): Promise<string> => invoke(IPC.clipboardRead),
  readClipboardContent: (): Promise<{ text: string; image: string | null }> =>
    invoke(IPC.clipboardReadContent),
  copyClipboardImage: (dataUrl: string): Promise<void> =>
    invoke(IPC.clipboardWriteImage, dataUrl),

  openExternal: (url: string): Promise<void> => invoke(IPC.shellOpenExternal, url),
  openLocalProgram: (programPath: string): Promise<void> =>
    invoke(IPC.shellOpenLocalProgram, programPath),

  exportData: (): Promise<ExportPayload> => invoke(IPC.dataExport),
  exportDataAsExcel: (entryIds?: string[]): Promise<Uint8Array> =>
    invoke(IPC.dataExportExcel, entryIds),
  exportDataAsCsv: (formatId: string, entryIds?: string[]): Promise<string> =>
    invoke(IPC.dataExportCsv, { formatId, entryIds }),
  importData: (payload: VaultImportPayload): Promise<number> => invoke(IPC.dataImport, payload),
  previewImport: (request: ImportPreviewRequest): Promise<ImportPreviewResult> =>
    invoke(IPC.dataImportPreview, request),
  commitImport: (request: ImportCommitRequest): Promise<number> =>
    invoke(IPC.dataImportCommit, request),

  getEmailBackupSettings: (): Promise<EmailBackupSettings> => invoke(IPC.emailBackupGet),
  getEmailBackupPassword: (): Promise<string> => invoke(IPC.emailBackupGetPassword),
  updateEmailBackupSettings: (partial: EmailBackupSettingsUpdate): Promise<EmailBackupSettings> =>
    invoke(IPC.emailBackupUpdate, partial),
  testEmailBackupConnection: (): Promise<void> => invoke(IPC.emailBackupTest),
  sendEmailBackup: (payload: EmailBackupSendPayload): Promise<EmailBackupSettings> =>
    invoke(IPC.emailBackupSend, payload),

  getSyncStatus: (): Promise<SyncStatus> => invoke(IPC.syncStatus),
  exportSyncBundle: (
    masterPassword: string,
  ): Promise<{ buffer: Uint8Array; revision: number; sizeBytes: number }> =>
    invoke(IPC.syncExportBundle, masterPassword),
  importSyncBundle: (payload: {
    masterPassword: string
    buffer: Uint8Array
  }): Promise<SyncMergeResult> => invoke(IPC.syncImportBundle, payload),
  getWifiSyncSettings: (): Promise<WifiSyncSettings> => invoke(IPC.wifiSyncGetSettings),
  updateWifiSyncSettings: (partial: Partial<WifiSyncSettings>): Promise<WifiSyncSettings> =>
    invoke(IPC.wifiSyncUpdateSettings, partial),
  getWifiSyncServerStatus: (): Promise<WifiSyncServerStatus> =>
    invoke(IPC.wifiSyncServerStatus),
  getWifiSyncPairingInfo: (): Promise<WifiSyncPairingInfo> => invoke(IPC.wifiSyncPairingInfo),
  regenerateWifiSyncAccessPassword: (): Promise<string> =>
    invoke(IPC.wifiSyncRegenerateAccessPassword),
  startWifiSyncServer: (): Promise<WifiSyncServerStatus> => invoke(IPC.wifiSyncStartServer),
  stopWifiSyncServer: (): Promise<WifiSyncServerStatus> => invoke(IPC.wifiSyncStopServer),
  getWifiSyncVerificationCode: (fingerprint: string): Promise<string> =>
    invoke(IPC.wifiSyncGetVerificationCode, fingerprint),
  discoverWifiSyncServers: (): Promise<WifiSyncDiscoveredServer[]> => invoke(IPC.wifiSyncDiscover),
  pullWifiSyncMerge: (payload: WifiSyncClientPullPayload): Promise<SyncMergeResult> =>
    invoke(IPC.wifiSyncPullMerge, payload),
  pullWifiSyncMergeQr: (payload: {
    qrPayload: string
    masterPassword: string
    deviceName?: string
  }): Promise<SyncMergeResult> => invoke(IPC.wifiSyncPullMergeQr, payload),
  getFolderSyncSettings: (): Promise<FolderSyncSettings> => invoke(IPC.folderSyncGetSettings),
  updateFolderSyncSettings: (partial: Partial<FolderSyncSettings>): Promise<FolderSyncSettings> =>
    invoke(IPC.folderSyncUpdateSettings, partial),
  getFolderSyncStatus: (): Promise<FolderSyncStatus> => invoke(IPC.folderSyncStatus),
  pickFolderSyncDirectory: (): Promise<string | null> => invoke(IPC.folderSyncPickDirectory),
  connectFolderSync: (payload: {
    folderPath: string
    masterPassword: string
  }): Promise<SyncMergeResult> => invoke(IPC.folderSyncConnect, payload),
  disconnectFolderSync: (): Promise<FolderSyncSettings> => invoke(IPC.folderSyncDisconnect),
  syncFolderNow: (masterPassword: string): Promise<SyncMergeResult> =>
    invoke(IPC.folderSyncSyncNow, masterPassword),
  onScheduledBackupDue: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.scheduledBackupDue, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.scheduledBackupDue, listener)
  },
  onSystemLockScreen: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.systemLockScreen, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.systemLockScreen, listener)
  },

  hideQuickBar: (): void => ipcRenderer.send(QUICKBAR_CHANNELS.hide),
  showQuickBar: (): void => ipcRenderer.send(QUICKBAR_CHANNELS.show),
  quickBarShowMain: (): void => ipcRenderer.send(QUICKBAR_CHANNELS.showMain),
  quickBarFocusEntry: (entryId: string): void =>
    ipcRenderer.send(QUICKBAR_CHANNELS.focusEntry, entryId),
  resizeQuickBar: (height: number): void => ipcRenderer.send(QUICKBAR_CHANNELS.resize, height),
  setQuickBarDetailOpen: (open: boolean): Promise<void> =>
    ipcRenderer.invoke(QUICKBAR_CHANNELS.setDetailOpen, open),
  onQuickBarShown: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.quickBarShown, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.quickBarShown, listener)
  },
  onQuickBarFocusEntry: (handler: (entryId: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, entryId: string): void =>
      handler(entryId)
    ipcRenderer.on(IPC_EVENTS.quickBarFocusEntry, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.quickBarFocusEntry, listener)
  },
  notifyThemeChanged: (): void => ipcRenderer.send('theme:notify-change'),
  onThemeChanged: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.themeChanged, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.themeChanged, listener)
  },
  setQuickBarBackground: (color: string): void =>
    ipcRenderer.send('quickbar:set-background', color),
  setClipboardWindowBackground: (color: string): void =>
    ipcRenderer.send(CLIPBOARD_WINDOW_CHANNELS.setBackground, color),
  hideClipboardWindow: (): void => ipcRenderer.send(CLIPBOARD_WINDOW_CHANNELS.hide),
  showClipboardWindow: (): void => ipcRenderer.send(CLIPBOARD_WINDOW_CHANNELS.show),
  getClipboardWindowPinned: (): Promise<boolean> =>
    ipcRenderer.invoke(CLIPBOARD_WINDOW_CHANNELS.getPinned),
  toggleClipboardWindowPinned: (): Promise<boolean> =>
    ipcRenderer.invoke(CLIPBOARD_WINDOW_CHANNELS.togglePinned),
  onClipboardWindowShown: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.clipboardWindowShown, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.clipboardWindowShown, listener)
  },
  onClipboardWindowDisabled: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.clipboardWindowDisabled, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.clipboardWindowDisabled, listener)
  },

  openNotesManager: (): Promise<boolean> => invoke(IPC.notesManagerOpen),
  closeNotesManager: (): void => ipcRenderer.send(IPC.notesManagerClose),
  listNotes: (filter: NoteFilter = 'all', query = ''): Promise<StickyNote[]> =>
    invoke(IPC.notesList, { filter, query }),
  getNote: (id: string): Promise<StickyNote | null> => invoke(IPC.notesGet, id),
  createNote: (input?: Partial<StickyNoteInput>): Promise<StickyNote> => invoke(IPC.notesCreate, input),
  updateNote: (id: string, input: StickyNoteInput): Promise<StickyNote> => invoke(IPC.notesUpdate, { id, input }),
  deleteNote: (id: string): Promise<void> => invoke(IPC.notesDelete, id),
  restoreNote: (id: string): Promise<StickyNote> => invoke(IPC.notesRestore, id),
  permanentlyDeleteNote: (id: string): Promise<void> => invoke(IPC.notesDeletePermanent, id),
  toggleNoteFavorite: (id: string): Promise<StickyNote> => invoke(IPC.notesToggleFavorite, id),
  listNoteBooks: (): Promise<NoteBook[]> => invoke(IPC.notesBooksList),
  createNoteBook: (name: string): Promise<NoteBook> => invoke(IPC.notesBooksCreate, name),
  updateNoteBook: (id: string, name: string): Promise<NoteBook> => invoke(IPC.notesBooksUpdate, { id, name }),
  deleteNoteBook: (id: string, targetBookId?: string, deleteNotes = false): Promise<void> =>
    invoke(IPC.notesBooksDelete, { id, targetBookId, deleteNotes }),
  openNoteWindow: (id: string): Promise<boolean> => invoke(IPC.noteWindowOpen, id),
  hideNoteWindow: (id: string): void => ipcRenderer.send(IPC.noteWindowHide, id),
  toggleNoteWindowAlwaysOnTop: (id: string): Promise<boolean> => invoke(IPC.noteWindowToggleAlwaysOnTop, id),
  onNotesChanged: (handler: (id: string | null) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, id: string | null): void => handler(id)
    ipcRenderer.on(IPC_EVENTS.notesChanged, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.notesChanged, listener)
  },
  onNotesFlush: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.notesFlush, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.notesFlush, listener)
  },

  openDetailWindow: (entryId: string): Promise<boolean> => invoke(IPC.detailWindowOpen, entryId),
  closeDetailWindow: (): void => ipcRenderer.send(IPC.detailWindowClose),
  notifyDetailWindowReady: (): void => ipcRenderer.send(IPC.detailWindowReady),
  detailWindowSelectEntry: (entryId: string): void =>
    ipcRenderer.send(IPC.detailWindowSelectEntry, entryId),
  notifyVaultDataChanged: (): void => ipcRenderer.send(IPC.vaultDataNotifyChanged),
  onDetailWindowSelectEntry: (handler: (entryId: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, entryId: string): void => handler(entryId)
    ipcRenderer.on(IPC_EVENTS.detailWindowSelectEntry, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.detailWindowSelectEntry, listener)
  },
  onDetailWindowOpened: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.detailWindowOpened, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.detailWindowOpened, listener)
  },
  onDetailWindowClosed: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.detailWindowClosed, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.detailWindowClosed, listener)
  },
  onVaultDataChanged: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.vaultDataChanged, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.vaultDataChanged, listener)
  },
  getDetailWindowAlwaysOnTop: (): Promise<boolean> =>
    invoke(IPC.detailWindowGetAlwaysOnTop),
  toggleDetailWindowAlwaysOnTop: (): Promise<boolean> =>
    invoke(IPC.detailWindowToggleAlwaysOnTop),
  getWindowAlwaysOnTop: (): Promise<boolean> =>
    invoke(IPC.windowGetAlwaysOnTop),
  toggleWindowAlwaysOnTop: (): Promise<boolean> =>
    invoke(IPC.windowToggleAlwaysOnTop),
  getWindowMaximized: (): Promise<boolean> =>
    invoke(IPC.windowGetMaximized),
  isLaunchAtLoginAvailable: (): Promise<boolean> =>
    invoke(IPC.launchAtLoginAvailable),
  onWindowMaximizeChanged: (handler: (maximized: boolean) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean): void => handler(maximized)
    ipcRenderer.on(IPC_EVENTS.windowMaximizeChanged, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.windowMaximizeChanged, listener)
  },
  onTrayOpenSettings: (handler: () => void): (() => void) => {
    const listener = (): void => handler()
    ipcRenderer.on(IPC_EVENTS.trayOpenSettings, listener)
    return () => ipcRenderer.removeListener(IPC_EVENTS.trayOpenSettings, listener)
  },

  listAttachments: (entryId: string): Promise<EntryAttachmentMeta[]> =>
    invoke(IPC.attachmentsList, entryId),
  addAttachment: (entryId: string): Promise<EntryAttachmentMeta | null> =>
    invoke(IPC.attachmentsAdd, entryId),
  deleteAttachment: (attachmentId: string): Promise<void> =>
    invoke(IPC.attachmentsDelete, attachmentId),
  openAttachment: (attachmentId: string): Promise<string> =>
    invoke(IPC.attachmentsOpen, attachmentId),
  saveAttachmentAs: (attachmentId: string): Promise<boolean> =>
    invoke(IPC.attachmentsSaveAs, attachmentId),
}
