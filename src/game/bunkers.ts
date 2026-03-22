import { BUNKER_COUNT, BUNKER_W, BUNKER_H, BUNKER_Y, CANVAS_W } from './constants.ts'
import type { Bunker } from './types.ts'

// ---------------------------------------------------------------------------
// Bunker bitmap construction
// ---------------------------------------------------------------------------
// Classic Space Invaders arch shape:
//   Rows 0-23: all 48 columns alive
//   Rows 24-31: only cols 0-9 (left leg) and cols 38-47 (right leg) alive
//              (central gap = the notch at the bottom middle)

export function createBunkerPixels(): Uint8Array {
  const pixels = new Uint8Array(BUNKER_W * BUNKER_H)
  for (let row = 0; row < BUNKER_H; row++) {
    for (let col = 0; col < BUNKER_W; col++) {
      let alive: number
      if (row < 24) {
        alive = 1
      } else {
        // Only left leg (cols 0-9) and right leg (cols 38-47) survive
        alive = (col <= 9 || col >= 38) ? 1 : 0
      }
      pixels[row * BUNKER_W + col] = alive
    }
  }
  return pixels
}

// Build all 4 bunkers evenly spaced
export function createBunkers(): Bunker[] {
  const bunkers: Bunker[] = []
  // Calculate spacing so 4 bunkers (each 48px wide) are evenly spread
  // across the 800px canvas.
  // Usable width = CANVAS_W, divide into 5 equal gaps (before, between, after)
  const spacing = Math.floor((CANVAS_W - BUNKER_COUNT * BUNKER_W) / (BUNKER_COUNT + 1))
  for (let i = 0; i < BUNKER_COUNT; i++) {
    const x = spacing + i * (BUNKER_W + spacing)
    bunkers.push({
      x,
      y: BUNKER_Y,
      pixels: createBunkerPixels(),
    })
  }
  return bunkers
}

// Check if a point (px, py) hits a live bunker pixel.
// Returns { bunkerIndex, pixelIndex } or null.
export function hitTestBunker(
  bunkers: Bunker[],
  px: number,
  py: number
): { bunkerIndex: number; pixelIndex: number } | null {
  for (let i = 0; i < bunkers.length; i++) {
    const b = bunkers[i]
    const lx = Math.floor(px - b.x)
    const ly = Math.floor(py - b.y)
    if (lx < 0 || lx >= BUNKER_W || ly < 0 || ly >= BUNKER_H) continue
    const idx = ly * BUNKER_W + lx
    if (b.pixels[idx]) {
      return { bunkerIndex: i, pixelIndex: idx }
    }
  }
  return null
}

// Check if a rect overlaps ANY bunker bounding box.
// Returns the first bunker index found, or -1.
export function bunkerAABBTest(
  bunkers: Bunker[],
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number {
  for (let i = 0; i < bunkers.length; i++) {
    const b = bunkers[i]
    if (rx < b.x + BUNKER_W && rx + rw > b.x && ry < b.y + BUNKER_H && ry + rh > b.y) {
      return i
    }
  }
  return -1
}

// Carve a rectangular crater into a bunker bitmap.
// craterW/craterH are the crater dimensions.
// cx/cy are the CENTRE of the crater in bunker-local coords.
export function carveCrater(
  bunker: Bunker,
  cx: number,
  cy: number,
  craterW: number,
  craterH: number
): void {
  const halfW = Math.floor(craterW / 2)
  const halfH = Math.floor(craterH / 2)
  const x0 = Math.max(0, cx - halfW)
  const x1 = Math.min(BUNKER_W - 1, cx + halfW)
  const y0 = Math.max(0, cy - halfH)
  const y1 = Math.min(BUNKER_H - 1, cy + halfH)
  for (let row = y0; row <= y1; row++) {
    for (let col = x0; col <= x1; col++) {
      bunker.pixels[row * BUNKER_W + col] = 0
    }
  }
}
