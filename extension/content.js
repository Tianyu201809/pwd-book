const ROOT_ID = 'pwdbook-fill-root'
const SCAN_DEBOUNCE_MS = 250
const UI_STORAGE = {
  collapsed: 'pwdbook-ui-collapsed',
  x: 'pwdbook-ui-x',
  y: 'pwdbook-ui-y',
}

const KEY_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11.5 11.5 21 2"/><path d="M16 2h5v5"/></svg>`
const CHEVRON_SVG = `<svg class="pwdbook-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>`
const COLLAPSE_SVG = `<svg class="pwdbook-collapse-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`
const EXPAND_SVG = `<svg class="pwdbook-collapse-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>`

// 部分页面（opaque origin / 禁用存储 / 沙箱 iframe）访问 localStorage 会抛异常，
// 不能让 UI 偏好读写中断后续的自动填充流程。
function storageGet(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function storageSet(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* 忽略：不影响填充 */
  }
}

function readUiCollapsed() {
  return storageGet(UI_STORAGE.collapsed) === '1'
}

function saveUiCollapsed(collapsed) {
  storageSet(UI_STORAGE.collapsed, collapsed ? '1' : '0')
}

function saveUiPosition(root) {
  const rect = root.getBoundingClientRect()
  storageSet(UI_STORAGE.x, String(Math.round(rect.left)))
  storageSet(UI_STORAGE.y, String(Math.round(rect.top)))
}

function applyUiPreferences(root) {
  if (readUiCollapsed()) {
    root.classList.add('is-collapsed')
  }

  const x = storageGet(UI_STORAGE.x)
  const y = storageGet(UI_STORAGE.y)
  if (x == null || y == null) return

  root.style.right = 'auto'
  root.style.left = `${x}px`
  root.style.top = `${y}px`
}

function clampUiPosition(root) {
  const rect = root.getBoundingClientRect()
  const maxLeft = Math.max(0, window.innerWidth - root.offsetWidth)
  const maxTop = Math.max(0, window.innerHeight - root.offsetHeight)
  const left = Math.max(0, Math.min(rect.left, maxLeft))
  const top = Math.max(0, Math.min(rect.top, maxTop))
  root.style.right = 'auto'
  root.style.left = `${left}px`
  root.style.top = `${top}px`
  saveUiPosition(root)
}

function syncCollapseButton(root, collapseBtn) {
  const collapsed = root.classList.contains('is-collapsed')
  collapseBtn.innerHTML = collapsed ? EXPAND_SVG : COLLAPSE_SVG
  collapseBtn.title = collapsed ? '展开' : '收起'
  collapseBtn.setAttribute('aria-expanded', String(!collapsed))
  collapseBtn.setAttribute('aria-label', collapsed ? '展开' : '收起')
}

function toggleCollapse(root, collapseBtn) {
  root.classList.toggle('is-collapsed')
  syncCollapseButton(root, collapseBtn)
  saveUiCollapsed(root.classList.contains('is-collapsed'))
  clampUiPosition(root)
}

function setupDrag(root, handle) {
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return
    if (e.target.closest('.pwdbook-collapse-btn')) return

    const rect = root.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const startLeft = rect.left
    const startTop = rect.top

    root.style.right = 'auto'
    root.style.left = `${startLeft}px`
    root.style.top = `${startTop}px`
    root.classList.add('is-dragging')
    e.preventDefault()

    const onMove = (ev) => {
      const maxLeft = Math.max(0, window.innerWidth - root.offsetWidth)
      const maxTop = Math.max(0, window.innerHeight - root.offsetHeight)
      const left = Math.max(0, Math.min(startLeft + ev.clientX - startX, maxLeft))
      const top = Math.max(0, Math.min(startTop + ev.clientY - startY, maxTop))
      root.style.left = `${left}px`
      root.style.top = `${top}px`
    }

    const onUp = () => {
      root.classList.remove('is-dragging')
      saveUiPosition(root)
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }

    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  })
}

function createHeader(root) {
  const header = document.createElement('div')
  header.className = 'pwdbook-header'

  const brand = document.createElement('div')
  brand.className = 'pwdbook-brand'
  const mark = document.createElement('span')
  mark.className = 'pwdbook-mark'
  mark.innerHTML = KEY_ICON_SVG
  const title = document.createElement('span')
  title.className = 'pwdbook-title'
  title.textContent = 'PwdBook'
  brand.append(mark, title)

  const collapseBtn = document.createElement('button')
  collapseBtn.type = 'button'
  collapseBtn.className = 'pwdbook-collapse-btn'
  collapseBtn.addEventListener('mousedown', (e) => e.stopPropagation())
  collapseBtn.addEventListener('click', (e) => {
    e.stopPropagation()
    toggleCollapse(root, collapseBtn)
  })

  header.append(brand, collapseBtn)
  setupDrag(root, header)
  return header
}

function createPrimaryButton(label, onClick) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'pwdbook-btn pwdbook-btn-primary'
  btn.textContent = label
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return btn
}

let scanTimer = null
let lastMatchSignature = ''
let lastAutoFilledSignature = ''
let lastFillMode = ''

function shouldAutoFill({ signature, lastAutoFilledSignature, uiExists, exactPageMatch, hasPassword }) {
  if (!hasPassword) return false
  if (!exactPageMatch) return false
  if (!signature) return false
  if (!uiExists) return true
  return signature !== lastAutoFilledSignature
}

function isVisibleFillInput(el) {
  if (!el || !(el instanceof HTMLInputElement)) return false
  if (el.disabled || el.readOnly || el.type === 'hidden') return false
  const style = window.getComputedStyle(el)
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false
  }
  const rect = el.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

function findPasswordField() {
  const fields = document.querySelectorAll('input[type="password"]')
  for (const field of fields) {
    if (isVisibleFillInput(field)) return field
  }
  return null
}

function findUsernameField(passwordField) {
  const form = passwordField.closest('form')
  const scope = form || document
  const candidates = scope.querySelectorAll(
    'input[type="text"], input[type="email"], input:not([type]), input[type="tel"]',
  )
  let best = null
  for (const input of candidates) {
    if (input === passwordField || !isVisibleFillInput(input)) continue
    const name = (input.name || input.id || '').toLowerCase()
    if (name.includes('user') || name.includes('email') || name.includes('login')) {
      return input
    }
    if (!best) best = input
  }
  return best
}

function fillInput(el, value) {
  if (!el || value == null) return
  el.focus()
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter) {
    setter.call(el, value)
  } else {
    el.value = value
  }
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}

function removeUi() {
  document.getElementById(ROOT_ID)?.remove()
  lastMatchSignature = ''
  lastAutoFilledSignature = ''
  lastFillMode = ''
}

function matchSignature(matches, pageUrl) {
  return `${pageUrl}\u0000${matches.map((m) => m.id).join('\u0001')}`
}

function isOurUiNode(node) {
  const root = document.getElementById(ROOT_ID)
  if (!root || !node) return false
  return node === root || root.contains(node)
}

function shouldIgnoreMutation(record) {
  if (isOurUiNode(record.target)) return true
  if (record.addedNodes) {
    for (const n of record.addedNodes) {
      if (isOurUiNode(n)) return true
    }
  }
  if (record.removedNodes) {
    for (const n of record.removedNodes) {
      if (isOurUiNode(n)) return true
    }
  }
  return false
}

function createUi(matches, pageUrl, fillMode = 'automatic') {
  const signature = matchSignature(matches, pageUrl)
  if (!matches.length) {
    removeUi()
    return
  }
  if (
    signature === lastMatchSignature &&
    fillMode === lastFillMode &&
    document.getElementById(ROOT_ID)
  ) {
    return
  }

  removeUi()
  lastMatchSignature = signature
  lastFillMode = fillMode

  const root = document.createElement('div')
  root.id = ROOT_ID
  root.addEventListener('mousedown', (e) => e.stopPropagation())
  root.addEventListener('click', (e) => e.stopPropagation())

  const actions = document.createElement('div')
  actions.className = 'pwdbook-actions'

  root.appendChild(createHeader(root))
  root.appendChild(actions)

  const fillOne = async (entryId, fillTrigger) => {
    const res = await chrome.runtime.sendMessage({
      action: 'getCredential',
      fillTrigger,
      entryId,
      pageUrl,
    })
    if (!res?.ok) {
      if (res?.error === 'BROWSER_FILL_REQUIRES_CLICK') return
      alert(res?.error || 'Fill failed')
      return
    }
    const pwd = findPasswordField()
    if (!pwd) return
    const user = findUsernameField(pwd)
    fillInput(user, res.data.username)
    fillInput(pwd, res.data.password)
  }

  const exactPageMatch = matches.find((match) => match.exactPageMatch)
  let selectedId = exactPageMatch?.id || matches[0].id

  if (matches.length === 1) {
    const label = matches[0].title || matches[0].username || '登录'
    actions.appendChild(
      createPrimaryButton(`填充 · ${label}`, () => void fillOne(selectedId, 'explicit')),
    )
  } else {
    const picker = document.createElement('div')
    picker.className = 'pwdbook-picker'

    const toggle = document.createElement('button')
    toggle.type = 'button'
    toggle.className = 'pwdbook-btn pwdbook-btn-ghost pwdbook-picker-toggle'
    const toggleLabel = document.createElement('span')
    toggleLabel.textContent = formatMatchTitle(matches[0])
    toggle.append(toggleLabel)
    toggle.insertAdjacentHTML('beforeend', CHEVRON_SVG)

    const menu = document.createElement('div')
    menu.className = 'pwdbook-picker-menu'
    menu.hidden = true

    for (const m of matches) {
      const item = document.createElement('button')
      item.type = 'button'
      item.className = 'pwdbook-picker-item'
      const titleEl = document.createElement('span')
      titleEl.className = 'pwdbook-picker-item-title'
      titleEl.textContent = formatMatchTitle(m)
      item.appendChild(titleEl)
      if (m.username) {
        const userEl = document.createElement('span')
        userEl.className = 'pwdbook-picker-item-user'
        userEl.textContent = m.username
        item.appendChild(userEl)
      }
      item.addEventListener('click', (e) => {
        e.stopPropagation()
        selectedId = m.id
        toggleLabel.textContent = formatMatchTitle(m)
        menu.hidden = true
        picker.classList.remove('is-open')
        // A page may still be showing the mode returned by an earlier scan.
        // The desktop bridge checks the current mode before reading credentials.
        void fillOne(selectedId, 'automatic')
      })
      menu.appendChild(item)
    }

    toggle.addEventListener('click', (e) => {
      e.stopPropagation()
      const willOpen = menu.hidden
      menu.hidden = !willOpen
      picker.classList.toggle('is-open', willOpen)
      if (willOpen) {
        const closeMenu = () => {
          menu.hidden = true
          picker.classList.remove('is-open')
          document.removeEventListener('click', closeMenu, true)
        }
        setTimeout(() => document.addEventListener('click', closeMenu, true), 0)
      }
    })

    picker.append(toggle, menu)
    actions.appendChild(picker)
    actions.appendChild(
      createPrimaryButton('填充', () => {
        if (selectedId) void fillOne(selectedId, 'explicit')
      }),
    )
  }

  document.documentElement.appendChild(root)
  applyUiPreferences(root)
  const collapseBtn = root.querySelector('.pwdbook-collapse-btn')
  if (collapseBtn) syncCollapseButton(root, collapseBtn)
  clampUiPosition(root)

  if (
    fillMode !== 'manual' &&
    shouldAutoFill({
      signature,
      lastAutoFilledSignature,
      uiExists: Boolean(document.getElementById(ROOT_ID)),
      exactPageMatch: Boolean(exactPageMatch),
      hasPassword: Boolean(exactPageMatch?.hasPassword),
    })
  ) {
    lastAutoFilledSignature = signature
    void fillOne(selectedId, 'automatic')
  }
}

function formatMatchTitle(m) {
  return m.title || m.username || '登录'
}

async function scan() {
  const pwd = findPasswordField()
  if (!pwd) {
    removeUi()
    return
  }
  const pageUrl = location.href
  const res = await chrome.runtime.sendMessage({ action: 'matchLogins', pageUrl })
  if (!res?.ok) {
    removeUi()
    return
  }
  const matches = res.data?.matches ?? []
  createUi(matches, pageUrl, res.data?.fillMode ?? 'automatic')
}

function scheduleScan() {
  clearTimeout(scanTimer)
  scanTimer = setTimeout(() => void scan(), SCAN_DEBOUNCE_MS)
}

// 仅监听可能影响「密码框是否可填充」的属性，避免动画页面上频繁重扫
const OBSERVED_ATTRIBUTES = ['style', 'class', 'hidden', 'type', 'disabled', 'readonly']

const observer = new MutationObserver((records) => {
  if (records.every(shouldIgnoreMutation)) return
  scheduleScan()
})

// 先注册观察者再首扫：登录表单常以「改内联 style / class」的方式显示
// （如 app.js 的 showLoginOverlay 把 display:none 改成 flex），
// 不增删节点，仅 childList 无法捕获；且须避免首扫 await 期间漏掉该变更。
observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: OBSERVED_ATTRIBUTES,
})

void scan()
