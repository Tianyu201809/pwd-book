<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useAttrs, watch } from 'vue'
import { useTheme } from '@/composables/useTheme'
import { placeAnimalSelectDropdown, type AnimalSelectDropdownPlacement } from './animalSelectPosition'

defineOptions({ inheritAttrs: false })

const attrs = useAttrs()

const model = defineModel<string>({ required: true })

const props = withDefaults(
  defineProps<{
    options: { value: string | number; label: string }[]
    placeholder?: string
    disabled?: boolean
  }>(),
  {
    placeholder: '',
    disabled: false,
  },
)

const { isAnimalIsland } = useTheme()

const open = ref(false)
const hoveredKey = ref<string | null>(null)
const triggerRef = ref<HTMLElement | null>(null)
const dropdownRef = ref<HTMLElement | null>(null)
const placement = ref<AnimalSelectDropdownPlacement | null>(null)

const selectedLabel = computed(() => {
  const match = props.options.find((option) => String(option.value) === model.value)
  return match?.label || props.placeholder
})

const dropdownStyle = computed(() => {
  const current = placement.value
  if (!current) return { visibility: 'hidden' as const }
  return {
    left: `${current.left}px`,
    width: `${current.width}px`,
    maxHeight: `${current.maxHeight}px`,
    top: current.top == null ? 'auto' : `${current.top}px`,
    bottom: current.bottom == null ? 'auto' : `${current.bottom}px`,
  }
})

function onClassicChange(event: Event): void {
  model.value = (event.target as HTMLSelectElement).value
}

function updatePlacement(): void {
  const trigger = triggerRef.value
  if (!trigger) return
  const rect = trigger.getBoundingClientRect()
  const titlebar = document.querySelector('.titlebar')
  const titlebarBottom = titlebar instanceof HTMLElement ? titlebar.getBoundingClientRect().bottom : 0
  placement.value = placeAnimalSelectDropdown(
    {
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      width: rect.width,
    },
    {
      width: window.innerWidth,
      height: window.innerHeight,
      topInset: titlebarBottom + 8,
    },
    props.options.length,
  )
}

function closeDropdown(): void {
  open.value = false
  hoveredKey.value = null
}

function toggleDropdown(): void {
  if (props.disabled) return
  if (open.value) {
    closeDropdown()
    return
  }
  open.value = true
}

function selectOption(value: string): void {
  model.value = value
  closeDropdown()
}

function onDocumentPointerDown(event: MouseEvent): void {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || dropdownRef.value?.contains(target)) return
  closeDropdown()
}

function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeDropdown()
}

function bindOpenListeners(): void {
  document.addEventListener('mousedown', onDocumentPointerDown, true)
  document.addEventListener('keydown', onDocumentKeydown)
  window.addEventListener('resize', updatePlacement)
  window.addEventListener('scroll', updatePlacement, true)
}

function unbindOpenListeners(): void {
  document.removeEventListener('mousedown', onDocumentPointerDown, true)
  document.removeEventListener('keydown', onDocumentKeydown)
  window.removeEventListener('resize', updatePlacement)
  window.removeEventListener('scroll', updatePlacement, true)
}

watch(open, async (isOpen) => {
  if (!isOpen) {
    unbindOpenListeners()
    placement.value = null
    return
  }
  updatePlacement()
  bindOpenListeners()
  await nextTick()
  updatePlacement()
})

watch(
  () => props.disabled,
  (disabled) => {
    if (disabled) closeDropdown()
  },
)

onBeforeUnmount(() => {
  closeDropdown()
  unbindOpenListeners()
})
</script>

<template>
  <div
    v-if="isAnimalIsland"
    class="ui-animal-select"
    :class="attrs.class"
  >
    <button
      ref="triggerRef"
      type="button"
      class="ui-animal-select__trigger"
      :class="{ 'is-open': open, 'is-disabled': disabled }"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggleDropdown"
    >
      <span
        class="ui-animal-select__value"
        :class="{ 'is-placeholder': !model }"
      >
        {{ selectedLabel }}
      </span>
      <span
        class="ui-animal-select__arrow"
        :class="{ 'is-open': open }"
        aria-hidden="true"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </span>
    </button>
    <Teleport to="body">
      <div
        v-if="open"
        ref="dropdownRef"
        class="ui-animal-select__dropdown"
        role="listbox"
        :style="dropdownStyle"
      >
        <button
          v-for="opt in options"
          :key="String(opt.value)"
          type="button"
          class="ui-animal-select__option"
          :class="{
            'is-active': model === String(opt.value),
            'is-hovered': hoveredKey === String(opt.value),
          }"
          role="option"
          :aria-selected="model === String(opt.value)"
          @click="selectOption(String(opt.value))"
          @mouseenter="hoveredKey = String(opt.value)"
          @mouseleave="hoveredKey = null"
        >
          <span class="ui-animal-select__spacer" />
          {{ opt.label }}
          <span
            v-if="model === String(opt.value)"
            class="ui-animal-select__highlight"
          />
        </button>
      </div>
    </Teleport>
  </div>
  <select
    v-else
    :value="model"
    class="input-field ui-select-classic"
    :class="attrs.class"
    :disabled="disabled"
    @change="onClassicChange"
  >
    <option
      v-if="placeholder"
      value=""
      disabled
    >
      {{ placeholder }}
    </option>
    <option
      v-for="opt in options"
      :key="String(opt.value)"
      :value="String(opt.value)"
    >
      {{ opt.label }}
    </option>
  </select>
</template>

<style scoped>
.ui-select-classic {
  width: 100%;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  padding: 12px 36px 12px 14px;
  min-height: 44px;
  background-color: var(--input-bg);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%238a8b9a' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  background-size: 16px;
}

.ui-animal-select {
  position: relative;
  display: inline-block;
  min-width: 120px;
  max-width: 100%;
}

.ui-animal-select__trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-width: 140px;
  padding: 8px 13px;
  background: #fff;
  border: 2px solid #e8dcc8;
  border-radius: 12px;
  cursor: pointer;
  transition: border-color 0.2s, background-color 0.2s;
}

.ui-animal-select__trigger:hover:not(:disabled) {
  border-color: #d4c4a8;
  background: #fffdf7;
}

.ui-animal-select__trigger:disabled,
.ui-animal-select__trigger.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
  background: #f5f5f0;
}

.ui-animal-select__value {
  font-size: 14px;
  color: #725d42;
  font-weight: 600;
}

.ui-animal-select__value.is-placeholder {
  color: #a09080;
  font-weight: 400;
}

.ui-animal-select__arrow {
  display: flex;
  align-items: center;
  color: #a09080;
  transition: transform 0.2s, color 0.2s;
}

.ui-animal-select__arrow.is-open {
  transform: rotate(180deg);
  color: #19c8b9;
}
</style>

<style>
.ui-animal-select__dropdown {
  position: fixed;
  z-index: 1300;
  box-sizing: border-box;
  padding: 12px 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: #ffeea0;
  border-radius: 28px;
  box-shadow: 0 8px 24px rgba(107, 83, 68, 0.16);
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--scrollbar-thumb, #c4b89e) 42%, transparent) transparent;
}

.ui-animal-select__dropdown::-webkit-scrollbar {
  width: 6px;
}

.ui-animal-select__dropdown::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--scrollbar-thumb, #c4b89e) 50%, transparent);
  border-radius: 99px;
}

.ui-animal-select__option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 10px 30px 10px 14px;
  border: 0;
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  color: #725d42;
  cursor: pointer;
  white-space: nowrap;
}

.ui-animal-select__option.is-active,
.ui-animal-select__option.is-hovered {
  z-index: 1;
  font-weight: 700;
}

.ui-animal-select__spacer {
  width: 16px;
  font-size: 12px;
}

.ui-animal-select__highlight {
  position: absolute;
  left: 0;
  right: 0;
  top: 56%;
  transform: translateY(-50%);
  height: 14px;
  margin: 0 20px;
  background: #fc0;
  border-radius: 7px;
  z-index: -1;
  opacity: 0.3;
}
</style>
