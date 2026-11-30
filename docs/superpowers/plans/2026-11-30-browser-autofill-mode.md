# Browser Autofill Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent global automatic/manual browser-fill mode while preserving existing automatic behavior as the default.

**Architecture:** Store `browserFillMode` with account security settings, return the current mode with browser match results, and let the content script gate only implicit fill triggers on that mode. The browser settings panel exposes the mode choice when browser fill is enabled, with localized labels and descriptions.

**Tech Stack:** Vue 3, TypeScript, Electron IPC, Native Messaging protocol, browser extension content script, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-browser-autofill-mode-design.md`

## Global Constraints

- Keep automatic mode as the default for users whose stored settings do not contain a mode.
- Manual mode displays matching accounts and the fill bar, while only the explicit Fill button writes credentials.
- Automatic mode retains automatic filling on initial match and account selection changes.
- Keep the global bridge enable switch independent from the selected fill mode.

## Review Focus

- Legacy settings with no mode must resolve to automatic mode. Test in `settingsService.test.ts`.
- Invalid persisted mode values must resolve safely to automatic mode. Test in `settingsService.test.ts`.
- Manual mode must not fill on initial match or account switching, while explicit Fill still works. Test content-script fill trigger behavior.
- Match results must still provide the mode when no accounts match, without changing existing match response handling. Test bridge protocol/service behavior where practical.
- Switching modes must not change the bridge enabled state or discard the selected mode when the bridge is disabled. Test settings persistence/update behavior.

---

### Task 1: Persist the fill mode in account settings

**Files:**
- Modify: `src/shared/types.ts`
- Modify: `src/main/services/sessionService.ts`
- Modify: `src/main/services/settingsService.ts`
- Modify: `src/composables/useAppState.ts`
- Test: `src/main/services/settingsService.test.ts`

**Interfaces:**
- Produces: `SecuritySettings.browserFillMode: 'automatic' | 'manual'`, defaulting to `'automatic'`.

- [ ] **Step 1: Add tests for defaults, persistence, and invalid values**

Assert that missing mode reads as `'automatic'`, updating to `'manual'` persists across reads, and an unsupported stored value reads as `'automatic'`.

- [ ] **Step 2: Run the focused tests and verify the new assertions fail**

Run: `npm test -- src/main/services/settingsService.test.ts`

- [ ] **Step 3: Add `browserFillMode` to `SecuritySettings`, defaults, and the settings service**

Use the existing account database settings mechanism and validate stored values against `'automatic'` and `'manual'`.

- [ ] **Step 4: Run the focused settings tests**

Run: `npm test -- src/main/services/settingsService.test.ts`

Expected: PASS.

### Task 2: Deliver the mode to the extension and gate implicit filling

**Files:**
- Modify: `src/shared/browserBridgeProtocol.ts`
- Modify: `src/main/services/browserBridgeService.ts`
- Modify: `native-host/index.mjs`
- Modify: `src/shared/errors.ts`
- Modify: `extension/manifest.json`
- Modify: `extension/content.js`
- Test: `src/main/services/browserBridgeFillMode.test.ts`

**Interfaces:**
- Consumes: `SecuritySettings.browserFillMode` from Task 1.
- Produces: `matchLogins` response data containing `fillMode: 'automatic' | 'manual'` alongside `matches`.

- [ ] **Step 1: Add focused coverage for automatic and manual trigger behavior**

Verify automatic mode fills on first matching UI and account change, manual mode does neither, and clicking Fill invokes the same fill function in both modes.

- [ ] **Step 2: Run focused tests and verify the new assertions fail**

Run the relevant Vitest test file identified from the repository test setup.

- [ ] **Step 3: Include the mode in `matchLogins` responses and carry it through the extension message**

Retain existing `matches` data. `background.js` forwards Native Messaging responses unchanged, so no background script change is needed.

- [ ] **Step 4: Enforce the current mode before reading credentials**

In automatic mode, preserve first-match and account-switch filling. Skip first-match filling when the match response reports manual mode. Mark credential requests as automatic or explicit and enforce the current mode in the desktop bridge, including for tabs with stale match responses. Keep explicit filling available in both modes with the updated extension.

- [ ] **Step 5: Run focused bridge and extension tests**

Run `src/main/services/browserBridgeFillMode.test.ts`, `src/shared/browserAutofillPolicy.test.ts`, and `src/main/services/settingsService.test.ts`. Typecheck the typed bridge response.

Expected: PASS.

### Task 3: Add the mode selector and update browser documentation

**Files:**
- Modify: `src/components/BrowserSettingsPanel.vue`
- Modify: `src/i18n/locales/zh-CN.ts`
- Modify: `src/i18n/locales/en.ts`
- Modify: `docs/code-map/browser-autofill.md`

**Interfaces:**
- Consumes: `SecuritySettings.browserFillMode` and existing `updateSecuritySettings` API.

- [ ] **Step 1: Add localized selector copy**

Provide mode label, automatic/manual option labels, and concise descriptions in Chinese and English.

- [ ] **Step 2: Render and persist the selector in browser settings**

Show it when browser fill is enabled. Changing the option updates `browserFillMode` through `updateSecuritySettings`.

- [ ] **Step 3: Document the modes and their trigger behavior**

Update the browser autofill code map to describe the default automatic mode and manual-mode behavior.

- [ ] **Step 4: Run repository verification**

Run: `npm test`

Run: `npm run typecheck`

Run: `npm run build`

Expected: all commands pass.
