import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import type { BridgeResponse } from '../../shared/browserBridgeProtocol'
import { getBrowserBridgeStatus, startBrowserBridge, stopBrowserBridge } from './browserBridgeService'

const state = vi.hoisted(() => ({
  userData: '',
  fillMode: 'automatic' as 'automatic' | 'manual',
}))

vi.mock('electron', () => ({ app: { getPath: () => state.userData } }))
vi.mock('../detailWindow', () => ({ notifyVaultDataChanged: vi.fn() }))
vi.mock('./settingsService', () => ({
  getSecuritySettings: () => ({ browserFillEnabled: true, browserFillMode: state.fillMode }),
}))
vi.mock('./sessionService', () => ({ isUnlocked: () => true }))
vi.mock('./browserMatchService', () => ({
  matchLoginsForPage: () => [{ id: 'example', title: 'Example', username: 'demo' }],
}))
vi.mock('./categoryService', () => ({ listCategories: () => [] }))
vi.mock('./vaultService', () => ({
  getEntryById: () => ({ url: 'https://example.com', username: 'demo', password: 'test-password' }),
  touchEntry: vi.fn(),
}))

afterEach(() => {
  stopBrowserBridge()
  if (state.userData) rmSync(state.userData, { recursive: true, force: true })
  vi.unstubAllEnvs()
})

function sendNative(message: object): Promise<BridgeResponse> {
  const body = Buffer.from(JSON.stringify(message))
  const header = Buffer.alloc(4)
  header.writeUInt32LE(body.length)
  return new Promise((resolve, reject) => {
    const host = spawn(process.execPath, ['native-host/index.mjs'], {
      env: { ...process.env, PWD_BOOK_BRIDGE_CONFIG: join(state.userData, 'native-bridge.json') },
      stdio: ['pipe', 'pipe', 'inherit'],
    })
    const chunks: Buffer[] = []
    host.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    host.stdin.on('error', reject)
    host.on('error', reject)
    host.on('close', (code) => {
      try {
        if (code !== 0) throw new Error(`Native host exited with code ${code}`)
        resolve(JSON.parse(Buffer.concat(chunks).subarray(4).toString('utf8')))
      } catch (error) {
        reject(error)
      }
    })
    host.stdin.end(Buffer.concat([header, body]))
  })
}

it('checks the current mode when an already-matched page requests a credential', async () => {
  vi.stubEnv('APPDATA', '')
  state.userData = mkdtempSync(join(tmpdir(), 'pwdbook-fill-mode-'))
  state.fillMode = 'automatic'
  startBrowserBridge()
  await vi.waitFor(() => expect(getBrowserBridgeStatus().running).toBe(true))

  const pageUrl = 'https://example.com/login'
  const request = { action: 'getCredential', entryId: 'example', pageUrl }
  expect(await sendNative({ action: 'matchLogins', pageUrl })).toMatchObject({
    ok: true,
    data: { fillMode: 'automatic' },
  })
  expect(await sendNative(request)).toMatchObject({ ok: true })

  state.fillMode = 'manual'
  const implicit = await sendNative({ ...request, fillTrigger: 'automatic' })
  const legacy = await sendNative(request)
  const explicit = await sendNative({ ...request, fillTrigger: 'explicit' })
  expect(implicit).toEqual({ ok: false, error: 'BROWSER_FILL_REQUIRES_CLICK' })
  expect(legacy).toEqual({ ok: false, error: 'BROWSER_FILL_REQUIRES_CLICK' })
  expect(explicit).toMatchObject({ ok: true, data: { username: 'demo' } })
})
