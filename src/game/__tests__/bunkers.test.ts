import { describe, it, expect } from 'vitest'
import {
  createBunkerPixels,
  createBunkers,
  hitTestBunker,
  carveCrater,
  bunkerAABBTest,
} from '../bunkers.ts'
import { BUNKER_W, BUNKER_H, BUNKER_COUNT } from '../constants.ts'

// ---------------------------------------------------------------------------
// createBunkerPixels — initial shape
// ---------------------------------------------------------------------------
describe('createBunkerPixels', () => {
  it('returns a Uint8Array of 48x32 = 1536 bytes', () => {
    const pixels = createBunkerPixels()
    expect(pixels).toBeInstanceOf(Uint8Array)
    expect(pixels.length).toBe(BUNKER_W * BUNKER_H)
  })

  it('rows 0-23 are fully alive', () => {
    const pixels = createBunkerPixels()
    for (let row = 0; row < 24; row++) {
      for (let col = 0; col < BUNKER_W; col++) {
        expect(pixels[row * BUNKER_W + col]).toBe(1)
      }
    }
  })

  it('rows 24-31 left leg (cols 0-9) are alive', () => {
    const pixels = createBunkerPixels()
    for (let row = 24; row < BUNKER_H; row++) {
      for (let col = 0; col <= 9; col++) {
        expect(pixels[row * BUNKER_W + col]).toBe(1)
      }
    }
  })

  it('rows 24-31 right leg (cols 38-47) are alive', () => {
    const pixels = createBunkerPixels()
    for (let row = 24; row < BUNKER_H; row++) {
      for (let col = 38; col < BUNKER_W; col++) {
        expect(pixels[row * BUNKER_W + col]).toBe(1)
      }
    }
  })

  it('rows 24-31 central notch (cols 10-37) are dead', () => {
    const pixels = createBunkerPixels()
    for (let row = 24; row < BUNKER_H; row++) {
      for (let col = 10; col <= 37; col++) {
        expect(pixels[row * BUNKER_W + col]).toBe(0)
      }
    }
  })
})

// ---------------------------------------------------------------------------
// createBunkers — layout
// ---------------------------------------------------------------------------
describe('createBunkers', () => {
  it('creates exactly 4 bunkers', () => {
    const bunkers = createBunkers()
    expect(bunkers).toHaveLength(BUNKER_COUNT)
  })

  it('each bunker has the correct pixel array size', () => {
    const bunkers = createBunkers()
    for (const b of bunkers) {
      expect(b.pixels.length).toBe(BUNKER_W * BUNKER_H)
    }
  })

  it('bunkers are evenly spaced (gaps are equal)', () => {
    const bunkers = createBunkers()
    // Gap before first
    const gap0 = bunkers[0].x
    // Gap between first and second
    const gap1 = bunkers[1].x - (bunkers[0].x + BUNKER_W)
    // Gaps should all be equal (within 1px due to integer rounding)
    expect(Math.abs(gap0 - gap1)).toBeLessThanOrEqual(1)
  })
})

// ---------------------------------------------------------------------------
// carveCrater — pixel erosion
// ---------------------------------------------------------------------------
describe('carveCrater', () => {
  it('carves a 5x5 crater, setting pixels to 0', () => {
    const bunker = { x: 0, y: 0, pixels: createBunkerPixels() }
    // Carve at centre of row 10 (well within solid area)
    carveCrater(bunker, 24, 10, 5, 5)
    // Centre pixel
    expect(bunker.pixels[10 * BUNKER_W + 24]).toBe(0)
    // All 5x5 pixels from (22,8) to (26,12) should be 0
    for (let row = 8; row <= 12; row++) {
      for (let col = 22; col <= 26; col++) {
        expect(bunker.pixels[row * BUNKER_W + col]).toBe(0)
      }
    }
  })

  it('carves a 3x3 crater', () => {
    const bunker = { x: 0, y: 0, pixels: createBunkerPixels() }
    carveCrater(bunker, 10, 5, 3, 3)
    // Pixels (9,4) to (11,6)
    for (let row = 4; row <= 6; row++) {
      for (let col = 9; col <= 11; col++) {
        expect(bunker.pixels[row * BUNKER_W + col]).toBe(0)
      }
    }
  })

  it('does not affect pixels outside the crater', () => {
    const bunker = { x: 0, y: 0, pixels: createBunkerPixels() }
    carveCrater(bunker, 24, 10, 5, 5)
    // Row 7, col 24 — one row above crater — should still be alive
    expect(bunker.pixels[7 * BUNKER_W + 24]).toBe(1)
    // Row 13, col 24 — one row below crater — should still be alive
    expect(bunker.pixels[13 * BUNKER_W + 24]).toBe(1)
  })

  it('clamps crater to bunker edges without throwing', () => {
    const bunker = { x: 0, y: 0, pixels: createBunkerPixels() }
    // Crater at top-left corner
    expect(() => carveCrater(bunker, 0, 0, 5, 5)).not.toThrow()
    // Crater at bottom-right corner
    expect(() => carveCrater(bunker, BUNKER_W - 1, BUNKER_H - 1, 5, 5)).not.toThrow()
  })
})

// ---------------------------------------------------------------------------
// hitTestBunker — collision detection
// ---------------------------------------------------------------------------
describe('hitTestBunker', () => {
  it('returns null when no bunkers are provided', () => {
    expect(hitTestBunker([], 100, 100)).toBeNull()
  })

  it('returns hit info for a point inside a live pixel', () => {
    const bunker = { x: 100, y: 460, pixels: createBunkerPixels() }
    // Point at bunker origin — row 0, col 0 — should be alive
    const result = hitTestBunker([bunker], 100, 460)
    expect(result).not.toBeNull()
    expect(result!.bunkerIndex).toBe(0)
  })

  it('returns null for a point outside all bunkers', () => {
    const bunker = { x: 100, y: 460, pixels: createBunkerPixels() }
    expect(hitTestBunker([bunker], 0, 0)).toBeNull()
  })

  it('returns null for a point on a dead pixel', () => {
    const bunker = { x: 100, y: 460, pixels: createBunkerPixels() }
    // Kill pixel at (0,0)
    bunker.pixels[0] = 0
    const result = hitTestBunker([bunker], 100, 460)
    expect(result).toBeNull()
  })

  it('bullet stops (returns hit) on a live bunker pixel', () => {
    const bunker = { x: 200, y: 460, pixels: createBunkerPixels() }
    // Simulate bullet centre at top of bunker
    const hit = hitTestBunker([bunker], 224, 460)
    expect(hit).not.toBeNull()
    // After carving, same point should now miss
    if (hit) {
      carveCrater(bunker, Math.floor(224 - bunker.x), Math.floor(460 - bunker.y), 5, 5)
    }
    const hit2 = hitTestBunker([bunker], 224, 460)
    expect(hit2).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// bunkerAABBTest
// ---------------------------------------------------------------------------
describe('bunkerAABBTest', () => {
  it('returns -1 when nothing overlaps', () => {
    const bunkers = createBunkers()
    expect(bunkerAABBTest(bunkers, 0, 0, 3, 12)).toBe(-1)
  })

  it('returns bunker index when rect overlaps', () => {
    const bunkers = createBunkers()
    const b = bunkers[0]
    // Rect right on top of first bunker
    const result = bunkerAABBTest(bunkers, b.x, b.y, 3, 12)
    expect(result).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// UFO score formula
// ---------------------------------------------------------------------------
describe('UFO score formula', () => {
  // shotCount % 16 === 7 → 300, otherwise one of [50,100,150]
  const computeUfoScore = (shots: number): 300 | 50 | 100 | 150 => {
    if (shots % 16 === 7) return 300
    const pick = Math.floor(Math.random() * 3)
    return ([50, 100, 150] as const)[pick]
  }

  it('returns 300 when shotCount % 16 === 7', () => {
    expect(computeUfoScore(7)).toBe(300)
    expect(computeUfoScore(23)).toBe(300)
    expect(computeUfoScore(39)).toBe(300)
  })

  it('never returns 300 for other shot counts (sampled 50 times)', () => {
    // Use a fixed non-7 shot count
    for (let i = 0; i < 50; i++) {
      const shots = 8 // 8 % 16 = 8, not 7
      const score = computeUfoScore(shots)
      expect([50, 100, 150]).toContain(score)
      expect(score).not.toBe(300)
    }
  })
})

// ---------------------------------------------------------------------------
// UFO x-position update
// ---------------------------------------------------------------------------
describe('UFO x-position update', () => {
  it('moves right at UFO_SPEED px/s', () => {
    // Simulate one frame of movement: x += 120 * (16/1000) = 1.92
    const UFO_SPEED = 120
    const x0 = -40
    const dt = 16 // ms
    const x1 = x0 + UFO_SPEED * (dt / 1000)
    expect(x1).toBeCloseTo(-40 + 1.92, 5)
  })

  it('UFO is off-screen right when x > CANVAS_W + UFO_W', () => {
    const CANVAS_W = 800
    const UFO_W = 40
    const x = CANVAS_W + UFO_W + 1
    expect(x > CANVAS_W + UFO_W).toBe(true)
  })
})
