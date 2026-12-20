export type AnimalSelectTriggerRect = {
  top: number
  bottom: number
  left: number
  width: number
}

export type AnimalSelectViewport = {
  width: number
  height: number
  topInset?: number
}

export type AnimalSelectDropdownPlacement = {
  left: number
  width: number
  maxHeight: number
  openUp: boolean
  top: number | null
  bottom: number | null
}

const GAP = 6
const VIEW_PAD = 8
const MIN_WIDTH = 140
const OPTION_HEIGHT = 42
const DROPDOWN_PADDING = 24
const MIN_MAX_HEIGHT = 96

export function placeAnimalSelectDropdown(
  trigger: AnimalSelectTriggerRect,
  viewport: AnimalSelectViewport,
  optionCount: number,
): AnimalSelectDropdownPlacement {
  const width = Math.max(trigger.width, MIN_WIDTH)
  let left = trigger.left
  if (left + width > viewport.width - VIEW_PAD) {
    left = viewport.width - VIEW_PAD - width
  }
  if (left < VIEW_PAD) left = VIEW_PAD

  const topInset = Math.max(VIEW_PAD, viewport.topInset ?? VIEW_PAD)
  const desiredHeight = Math.max(optionCount, 1) * OPTION_HEIGHT + DROPDOWN_PADDING
  const spaceBelow = viewport.height - trigger.bottom - GAP - VIEW_PAD
  const spaceAbove = trigger.top - GAP - topInset
  const openUp = spaceBelow < Math.min(desiredHeight, 180) && spaceAbove > spaceBelow
  const available = Math.max(MIN_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow)
  const maxHeight = Math.min(desiredHeight, available, viewport.height - topInset - VIEW_PAD)

  if (openUp) {
    return {
      left,
      width,
      maxHeight,
      openUp: true,
      top: null,
      bottom: viewport.height - trigger.top + GAP,
    }
  }

  return {
    left,
    width,
    maxHeight,
    openUp: false,
    top: trigger.bottom + GAP,
    bottom: null,
  }
}
