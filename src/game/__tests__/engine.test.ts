import { describe, it, expect } from 'vitest'
import {
  computeStepInterval,
  createFormation,
  createFormationFromVariant,
  countAlive,
  getBottomAliens,
  checkFormationEdge,
  alienCanvasX,
} from '../formation.ts'
import { aabbOverlap } from '../GameEngine.ts'
import { AlienType, FormationVariant } from '../types.ts'
import {
  ALIEN_COLS,
  ALIEN_ROWS,
  ALIEN_SCORE,
  CANVAS_W,
  FORM_START_X,
  STEP_MIN_MS,
  STEP_BASE_MS,
  STEP_PER_ALIEN_MS,
  ALIEN_CELL_W,
} from '../constants.ts'

// ---------------------------------------------------------------------------
// Step interval formula
// ---------------------------------------------------------------------------
describe('computeStepInterval', () => {
  it('returns 800ms for a full formation on wave 1', () => {
    const total = ALIEN_COLS * ALIEN_ROWS // 55
    expect(computeStepInterval(total, 1)).toBe(STEP_BASE_MS)
  })

  it('decreases by ~13ms per alien killed', () => {
    const full = ALIEN_COLS * ALIEN_ROWS
    const interval55 = computeStepInterval(full, 1)
    const interval54 = computeStepInterval(full - 1, 1)
    expect(interval55 - interval54).toBe(STEP_PER_ALIEN_MS)
  })

  it('never goes below STEP_MIN_MS', () => {
    // With 0 alive on wave 1: 800 - 55*13 = 85, clamped to max(80,85)=85
    expect(computeStepInterval(0, 1)).toBeGreaterThanOrEqual(STEP_MIN_MS)
    expect(computeStepInterval(1, 1)).toBeGreaterThanOrEqual(STEP_MIN_MS)
  })

  it('applies wave reduction', () => {
    const wave1 = computeStepInterval(55, 1)
    const wave2 = computeStepInterval(55, 2)
    expect(wave1).toBeGreaterThan(wave2)
  })

  it('clamps wave bonus so interval does not go below STEP_MIN_MS', () => {
    // Wave 100 — would be hugely negative without clamping
    expect(computeStepInterval(55, 100)).toBeGreaterThanOrEqual(STEP_MIN_MS)
  })
})

// ---------------------------------------------------------------------------
// AABB collision
// ---------------------------------------------------------------------------
describe('aabbOverlap', () => {
  it('returns true for overlapping rects', () => {
    expect(aabbOverlap(0, 0, 10, 10, 5, 5, 10, 10)).toBe(true)
  })

  it('returns false for non-overlapping rects (right of)', () => {
    expect(aabbOverlap(0, 0, 10, 10, 11, 0, 10, 10)).toBe(false)
  })

  it('returns false for non-overlapping rects (below)', () => {
    expect(aabbOverlap(0, 0, 10, 10, 0, 11, 10, 10)).toBe(false)
  })

  it('returns false for edge-touching rects (no overlap)', () => {
    // ax + aw == bx is NOT an overlap (strictly less than)
    expect(aabbOverlap(0, 0, 10, 10, 10, 0, 10, 10)).toBe(false)
  })

  it('handles identical rects', () => {
    expect(aabbOverlap(5, 5, 20, 20, 5, 5, 20, 20)).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Bomb column selection
// ---------------------------------------------------------------------------
describe('getBottomAliens', () => {
  it('returns one entry per column with alive aliens', () => {
    const aliens = createFormation()
    const bottoms = getBottomAliens(aliens)
    expect(bottoms).toHaveLength(ALIEN_COLS)
  })

  it('returns the lowest row alien for each column', () => {
    const aliens = createFormation()
    const bottoms = getBottomAliens(aliens)
    for (const { col, index } of bottoms) {
      const a = aliens[index]
      expect(a.col).toBe(col)
      // In a fresh formation the lowest row is ALIEN_ROWS - 1
      expect(a.row).toBe(ALIEN_ROWS - 1)
    }
  })

  it('skips dead aliens', () => {
    const aliens = createFormation()
    // Kill all aliens in col 0
    aliens.filter(a => a.col === 0).forEach(a => { a.alive = false })
    const bottoms = getBottomAliens(aliens)
    const cols = bottoms.map(b => b.col)
    expect(cols).not.toContain(0)
    expect(bottoms).toHaveLength(ALIEN_COLS - 1)
  })

  it('returns empty array when no aliens alive', () => {
    const aliens = createFormation()
    aliens.forEach(a => { a.alive = false })
    expect(getBottomAliens(aliens)).toHaveLength(0)
  })
})

// ---------------------------------------------------------------------------
// Alien score by type
// ---------------------------------------------------------------------------
describe('ALIEN_SCORE', () => {
  it('squid scores 8 points', () => {
    expect(ALIEN_SCORE[AlienType.SQUID]).toBe(8)
  })

  it('crab scores 16 points', () => {
    expect(ALIEN_SCORE[AlienType.CRAB]).toBe(16)
  })

  it('octopus scores 32 points', () => {
    expect(ALIEN_SCORE[AlienType.OCTOPUS]).toBe(32)
  })
})

// ---------------------------------------------------------------------------
// Formation edge detection
// ---------------------------------------------------------------------------
describe('checkFormationEdge', () => {
  it('detects right edge when moving right', () => {
    const aliens = createFormation()
    // Push formX so rightmost alien (col 10) would exceed canvas
    // rightX = formX + 10 * ALIEN_CELL_W + ALIEN_W/2 + FORM_STEP_PX > CANVAS_W
    // We just put formX very far right
    const formX = CANVAS_W - 10 // near right edge
    expect(checkFormationEdge(aliens, formX, 1)).toBe(true)
  })

  it('detects left edge when moving left', () => {
    const aliens = createFormation()
    // Push formX so leftmost alien (col 0) would go past left edge
    const formX = 5 // near left edge
    expect(checkFormationEdge(aliens, formX, -1)).toBe(true)
  })

  it('returns false when in the middle of the field', () => {
    const aliens = createFormation()
    expect(checkFormationEdge(aliens, FORM_START_X, 1)).toBe(false)
    expect(checkFormationEdge(aliens, FORM_START_X, -1)).toBe(false)
  })

  it('returns false when no aliens are alive', () => {
    const aliens = createFormation()
    aliens.forEach(a => { a.alive = false })
    expect(checkFormationEdge(aliens, FORM_START_X, 1)).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Wave difficulty scaling
// ---------------------------------------------------------------------------
describe('wave difficulty scaling', () => {
  it('each successive wave starts faster', () => {
    const aliveCount = ALIEN_COLS * ALIEN_ROWS
    const intervals = [1, 2, 3, 4].map(w => computeStepInterval(aliveCount, w))
    for (let i = 1; i < intervals.length; i++) {
      expect(intervals[i]).toBeLessThanOrEqual(intervals[i - 1])
    }
  })

  it('interval never goes below STEP_MIN_MS regardless of wave', () => {
    for (let wave = 1; wave <= 20; wave++) {
      for (let alive = 0; alive <= 55; alive++) {
        expect(computeStepInterval(alive, wave)).toBeGreaterThanOrEqual(STEP_MIN_MS)
      }
    }
  })
})

// ---------------------------------------------------------------------------
// Formation structure
// ---------------------------------------------------------------------------
describe('createFormation', () => {
  it('creates 55 aliens (11 cols x 5 rows)', () => {
    const aliens = createFormation()
    expect(aliens).toHaveLength(ALIEN_COLS * ALIEN_ROWS)
  })

  it('top row (row 0) are all SQUID type', () => {
    const aliens = createFormation()
    const topRow = aliens.filter(a => a.row === 0)
    expect(topRow).toHaveLength(ALIEN_COLS)
    topRow.forEach(a => expect(a.type).toBe(AlienType.SQUID))
  })

  it('rows 1-2 are CRAB type', () => {
    const aliens = createFormation()
    const crabRows = aliens.filter(a => a.row === 1 || a.row === 2)
    crabRows.forEach(a => expect(a.type).toBe(AlienType.CRAB))
  })

  it('rows 3-4 are OCTOPUS type', () => {
    const aliens = createFormation()
    const octRows = aliens.filter(a => a.row === 3 || a.row === 4)
    octRows.forEach(a => expect(a.type).toBe(AlienType.OCTOPUS))
  })

  it('all aliens start alive with animFrame 0', () => {
    const aliens = createFormation()
    aliens.forEach(a => {
      expect(a.alive).toBe(true)
      expect(a.animFrame).toBe(0)
    })
  })
})

// ---------------------------------------------------------------------------
// alienCanvasX helper
// ---------------------------------------------------------------------------
describe('alienCanvasX', () => {
  it('col 0 returns formX', () => {
    expect(alienCanvasX(0, 100)).toBe(100)
  })

  it('col 1 returns formX + ALIEN_CELL_W', () => {
    expect(alienCanvasX(1, 100)).toBe(100 + ALIEN_CELL_W)
  })
})

// ---------------------------------------------------------------------------
// createFormationFromVariant
// ---------------------------------------------------------------------------
describe('createFormationFromVariant', () => {
  it('FULL — 55 alive aliens', () => {
    const aliens = createFormationFromVariant(FormationVariant.FULL)
    expect(countAlive(aliens)).toBe(55)
    expect(aliens).toHaveLength(ALIEN_COLS * ALIEN_ROWS)
  })

  it('BOTTOM_MISSING — 33 alive aliens (rows 0-2 only)', () => {
    const aliens = createFormationFromVariant(FormationVariant.BOTTOM_MISSING)
    expect(countAlive(aliens)).toBe(33) // 11 cols * 3 rows
    // Rows 3-4 should all be dead
    const octopusRows = aliens.filter(a => a.row >= 3)
    octopusRows.forEach(a => expect(a.alive).toBe(false))
  })

  it('SPARSE — 30 alive aliens (even columns only)', () => {
    const aliens = createFormationFromVariant(FormationVariant.SPARSE)
    expect(countAlive(aliens)).toBe(30) // 6 cols * 5 rows
    // Odd columns should all be dead
    const oddCols = aliens.filter(a => a.col % 2 !== 0)
    oddCols.forEach(a => expect(a.alive).toBe(false))
  })

  it('WEDGE — 20 alive aliens (outer columns only)', () => {
    const aliens = createFormationFromVariant(FormationVariant.WEDGE)
    expect(countAlive(aliens)).toBe(20) // 4 outer cols * 5 rows
    // Inner columns (2-8) should all be dead
    const innerCols = aliens.filter(a => a.col >= 2 && a.col <= 8)
    innerCols.forEach(a => expect(a.alive).toBe(false))
  })

  it('all variants produce 55 total alien slots', () => {
    for (const variant of Object.values(FormationVariant)) {
      const aliens = createFormationFromVariant(variant)
      expect(aliens).toHaveLength(ALIEN_COLS * ALIEN_ROWS)
    }
  })
})
