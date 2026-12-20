import { describe, expect, it } from 'vitest'
import { placeAnimalSelectDropdown } from './animalSelectPosition'

describe('placeAnimalSelectDropdown', () => {
  const viewport = { width: 1200, height: 760 }

  it('opens below the trigger when there is room', () => {
    const placed = placeAnimalSelectDropdown(
      { top: 200, bottom: 240, left: 800, width: 140 },
      viewport,
      3,
    )
    expect(placed.openUp).toBe(false)
    expect(placed.top).toBe(246)
    expect(placed.bottom).toBeNull()
    expect(placed.maxHeight).toBeGreaterThanOrEqual(3 * 42)
  })

  it('opens upward when the trigger sits near the bottom of the window', () => {
    const placed = placeAnimalSelectDropdown(
      { top: 700, bottom: 740, left: 800, width: 140 },
      viewport,
      16,
    )
    expect(placed.openUp).toBe(true)
    expect(placed.top).toBeNull()
    expect(placed.bottom).toBe(760 - 700 + 6)
    expect(placed.maxHeight).toBeLessThanOrEqual(700 - 6 - 8)
  })

  it('keeps the menu inside the viewport horizontally', () => {
    const placed = placeAnimalSelectDropdown(
      { top: 200, bottom: 240, left: 1120, width: 140 },
      viewport,
      4,
    )
    expect(placed.left + placed.width).toBeLessThanOrEqual(1200 - 8)
    expect(placed.left).toBeGreaterThanOrEqual(8)
  })

  it('caps height so long lists can scroll instead of leaving the window', () => {
    const placed = placeAnimalSelectDropdown(
      { top: 80, bottom: 120, left: 800, width: 140 },
      viewport,
      16,
    )
    expect(placed.maxHeight).toBeLessThan(16 * 42 + 24)
    expect(placed.maxHeight).toBeGreaterThan(96)
  })

  it('keeps an upward menu below the titlebar inset', () => {
    const placed = placeAnimalSelectDropdown(
      { top: 700, bottom: 740, left: 800, width: 140 },
      { ...viewport, topInset: 40 },
      16,
    )
    expect(placed.openUp).toBe(true)
    expect(placed.maxHeight).toBeLessThanOrEqual(700 - 6 - 40)
  })
})
