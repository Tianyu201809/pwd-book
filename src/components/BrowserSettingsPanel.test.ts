import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRenderer, nextTick, ref, type App } from 'vue'

const mocks = vi.hoisted(() => ({
  state: null as Record<string, unknown> | null,
  updateSecuritySettings: vi.fn(async () => undefined),
  showToast: vi.fn(),
}))

vi.mock('@/composables/useAppState', () => ({ useAppState: () => mocks.state }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: mocks.showToast }) }))
vi.mock('@/services/vaultApi', () => ({
  vaultApi: {
    getBrowserBridgeStatus: vi.fn(async () => ({ enabled: true, running: true, port: 1234, unlocked: true })),
    getNativeHostRegistrationInfo: vi.fn(async () => ({
      extensionId: '', registered: false, manifestPath: '', hostCmdPath: '', hostCmdExists: true,
    })),
  },
}))
vi.mock('@/components/browser/BrowserExtensionGuideModal.vue', () => ({ default: { render: () => null } }))
vi.mock('@/components/ui', async () => {
  const { defineComponent, h } = await import('vue')
  const passthrough = (tag: string) => defineComponent({
    inheritAttrs: false,
    setup: (_, { attrs, slots }) => () => h(tag, attrs, slots.default?.()),
  })
  const UiSelect = defineComponent({
    props: { modelValue: { type: String, default: '' }, options: { type: Array, default: () => [] } },
    emits: ['update:modelValue'],
    setup: (props, { attrs, emit }) => () => h('select', {
      ...attrs,
      value: props.modelValue,
      onChange: (event: { target: { value: string } }) => emit('update:modelValue', event.target.value),
    }, (props.options as Array<{ value: string; label: string }>).map((option) =>
      h('option', { value: option.value }, option.label))),
  })
  return {
    UiButton: passthrough('button'),
    UiCard: passthrough('section'),
    UiInput: passthrough('input'),
    UiSwitch: passthrough('input'),
    UiSelect,
  }
})

interface TestNode {
  type: string
  text: string
  props: Record<string, unknown>
  children: TestNode[]
  parent: TestNode | null
}

const makeNode = (type: string, text = ''): TestNode => ({ type, text, props: {}, children: [], parent: null })
const renderer = createRenderer<TestNode, TestNode>({
  querySelector: () => null,
  createElement: (type) => makeNode(type),
  createText: (text) => makeNode('text', text),
  createComment: (text) => makeNode('comment', text),
  setText: (node, text) => { node.text = text },
  setElementText: (node, text) => { node.text = text; node.children = [] },
  patchProp: (node, key, _previous, value) => { node.props[key] = value },
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
    node.parent = parent
    const index = anchor ? parent.children.indexOf(anchor) : -1
    parent.children.splice(index < 0 ? parent.children.length : index, 0, node)
  },
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1)
  },
  parentNode: (node) => node.parent,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
})

const flatten = (node: TestNode): TestNode[] => [node, ...node.children.flatMap(flatten)]
const settle = async () => { for (let i = 0; i < 6; i++) await nextTick() }

let app: App
let root: TestNode
let settings: ReturnType<typeof ref>

beforeEach(async () => {
  vi.stubGlobal('navigator', { language: 'en' })
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() })
  settings = ref({ browserFillEnabled: true, browserFillMode: 'automatic' })
  mocks.state = {
    securitySettings: settings,
    updateSecuritySettings: mocks.updateSecuritySettings,
    clearError: vi.fn(),
  }
  mocks.updateSecuritySettings.mockClear()
  root = makeNode('root')
  const { i18n } = await import('@/i18n')
  const { default: BrowserSettingsPanel } = await import('./BrowserSettingsPanel.vue')
  app = renderer.createApp(BrowserSettingsPanel)
  app.use(i18n)
  app.mount(root)
  await settle()
})

afterEach(() => {
  app?.unmount()
  vi.unstubAllGlobals()
})

describe('BrowserSettingsPanel fill mode', () => {
  it('shows the mode selector while browser fill is enabled', () => {
    const selector = flatten(root).find((node) => node.type === 'select')

    expect(selector).toBeDefined()
    expect(flatten(root).some((node) => node.text.includes('Fill behavior'))).toBe(true)
  })

  it('persists the selected fill mode', async () => {
    const selector = flatten(root).find((node) => node.type === 'select')!
    const onChange = selector.props.onChange as (event: { target: { value: string } }) => void

    onChange({ target: { value: 'manual' } })
    await settle()

    expect(mocks.updateSecuritySettings).toHaveBeenCalledWith({ browserFillMode: 'manual' })
  })
})
