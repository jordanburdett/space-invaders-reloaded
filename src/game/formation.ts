import {
  ALIEN_COLS,
  ALIEN_ROWS,
  ALIEN_CELL_W,
  ALIEN_CELL_H,
  FORM_START_X,
  FORM_START_Y,
  STEP_BASE_MS,
  STEP_PER_ALIEN_MS,
  STEP_MIN_MS,
  STEP_WAVE_REDUCTION_MS,
  CANVAS_W,
  FORM_STEP_PX,
  ALIEN_W,
} from './constants.ts'
import { AlienType, FormationVariant, type Alien } from './types.ts'

// Return alien type for a given row (0-indexed from top)
export function alienTypeForRow(row: number): AlienType {
  if (row === 0) return AlienType.SQUID
  if (row <= 2) return AlienType.CRAB
  return AlienType.OCTOPUS
}

// Build a fresh formation flat array
export function createFormation(): Alien[] {
  const aliens: Alien[] = []
  for (let row = 0; row < ALIEN_ROWS; row++) {
    for (let col = 0; col < ALIEN_COLS; col++) {
      aliens.push({
        col,
        row,
        type: alienTypeForRow(row),
        alive: true,
        animFrame: 0,
      })
    }
  }
  return aliens
}

// Get the formation origin for a given wave (0-indexed)
export function formationOriginForWave(): { x: number; y: number } {
  return { x: FORM_START_X, y: FORM_START_Y }
}

// Compute step interval given alive count and wave number
export function computeStepInterval(aliveCount: number, wave: number): number {
  const waveBonus = (wave - 1) * STEP_WAVE_REDUCTION_MS
  const base = STEP_BASE_MS - waveBonus
  const raw = base - (ALIEN_COLS * ALIEN_ROWS - aliveCount) * STEP_PER_ALIEN_MS
  return Math.max(STEP_MIN_MS, raw)
}

// Get the column bounds (leftmost/rightmost alive alien columns)
export function getFormationBounds(aliens: Alien[]): {
  minCol: number
  maxCol: number
  hasAlive: boolean
} {
  let minCol = ALIEN_COLS
  let maxCol = -1
  for (const a of aliens) {
    if (a.alive) {
      if (a.col < minCol) minCol = a.col
      if (a.col > maxCol) maxCol = a.col
    }
  }
  return { minCol, maxCol, hasAlive: maxCol >= 0 }
}

// Get absolute canvas X for an alien column given formX (x of col-0 centre)
export function alienCanvasX(col: number, formX: number): number {
  return formX + col * ALIEN_CELL_W
}

// Get absolute canvas Y for an alien row given formY (y of row-0 centre)
export function alienCanvasY(row: number, formY: number): number {
  return formY + row * ALIEN_CELL_H
}

// Check whether the formation would hit a wall on the NEXT step in direction dir
// Returns true if the formation should descend + reverse instead
export function checkFormationEdge(
  aliens: Alien[],
  formX: number,
  dir: number
): boolean {
  const { minCol, maxCol, hasAlive } = getFormationBounds(aliens)
  if (!hasAlive) return false

  const leftX = alienCanvasX(minCol, formX) - ALIEN_W / 2
  const rightX = alienCanvasX(maxCol, formX) + ALIEN_W / 2

  if (dir > 0) {
    return rightX + FORM_STEP_PX > CANVAS_W
  } else {
    return leftX - FORM_STEP_PX < 0
  }
}

// For each column, find the lowest (highest row number) alive alien
// Returns array of { col, alienIndex } for eligible bombers
export function getBottomAliens(
  aliens: Alien[]
): Array<{ col: number; index: number }> {
  const colBottom: Map<number, { row: number; index: number }> = new Map()
  for (let i = 0; i < aliens.length; i++) {
    const a = aliens[i]
    if (!a.alive) continue
    const existing = colBottom.get(a.col)
    if (!existing || a.row > existing.row) {
      colBottom.set(a.col, { row: a.row, index: i })
    }
  }
  return Array.from(colBottom.entries()).map(([col, v]) => ({
    col,
    index: v.index,
  }))
}

// Shuffle array in-place (Fisher-Yates)
export function shuffleArray<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

// Build a formation based on a FormationVariant
// Returns aliens with alive=true only for the cells included in that variant
export function createFormationFromVariant(variant: FormationVariant): Alien[] {
  // Build full formation first
  const all: Alien[] = []
  for (let row = 0; row < ALIEN_ROWS; row++) {
    for (let col = 0; col < ALIEN_COLS; col++) {
      all.push({
        col,
        row,
        type: alienTypeForRow(row),
        alive: false, // default dead; variants below mark alive
        animFrame: 0,
      })
    }
  }

  const setAlive = (row: number, col: number) => {
    const idx = row * ALIEN_COLS + col
    if (idx >= 0 && idx < all.length) all[idx].alive = true
  }

  if (variant === FormationVariant.FULL) {
    // All 55 aliens alive
    for (const a of all) a.alive = true
  } else if (variant === FormationVariant.BOTTOM_MISSING) {
    // 33 aliens: rows 0-2 only (squid row + 2 crab rows — no octopuses)
    for (let row = 0; row <= 2; row++) {
      for (let col = 0; col < ALIEN_COLS; col++) {
        setAlive(row, col)
      }
    }
  } else if (variant === FormationVariant.SPARSE) {
    // Alternating columns: 0, 2, 4, 6, 8, 10 — all rows (30 aliens)
    for (let row = 0; row < ALIEN_ROWS; row++) {
      for (let col = 0; col < ALIEN_COLS; col += 2) {
        setAlive(row, col)
      }
    }
  } else if (variant === FormationVariant.WEDGE) {
    // Outer columns only: 0, 1, 9, 10 — all rows (20 aliens)
    const outerCols = [0, 1, 9, 10]
    for (let row = 0; row < ALIEN_ROWS; row++) {
      for (const col of outerCols) {
        setAlive(row, col)
      }
    }
  }

  return all
}

// Count alive aliens in a formation
export function countAlive(aliens: Alien[]): number {
  return aliens.filter(a => a.alive).length
}
