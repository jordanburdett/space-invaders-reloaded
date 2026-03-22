// Daily challenge utilities — seeded waves, localStorage gate, result sharing

import { mulberry32 } from './prng.ts'
import { FormationVariant, type WaveConfig, type WaveResult } from './types.ts'

// ---------------------------------------------------------------------------
// Seed + key helpers
// ---------------------------------------------------------------------------

export function getDailySeed(): number {
  const now = new Date()
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
}

export function getDailyKey(): string {
  const seed = getDailySeed()
  // seed IS the YYYYMMDD integer
  return `si-daily-${seed}`
}

// ---------------------------------------------------------------------------
// Wave generation
// ---------------------------------------------------------------------------

const FORMATION_VARIANTS: FormationVariant[] = [
  FormationVariant.FULL,
  FormationVariant.BOTTOM_MISSING,
  FormationVariant.SPARSE,
  FormationVariant.WEDGE,
]

// Step interval offsets (ms): positive = slower, negative = faster
const STEP_OFFSETS = [0, -50, -100, -150, 50, 100, -200, 0, -75, 25]
// Bomb rate multipliers
const BOMB_MULTIPLIERS = [1.0, 1.2, 0.8, 1.5, 1.0, 1.3, 0.7, 1.8, 1.1, 1.4]

export function generateDailyWaves(seed: number): WaveConfig[] {
  const rand = mulberry32(seed)
  const configs: WaveConfig[] = []

  for (let i = 0; i < 10; i++) {
    // Pick formation variant from available pool
    const formationIdx = Math.floor(rand() * FORMATION_VARIANTS.length)
    const formation = FORMATION_VARIANTS[formationIdx]

    // Pick step interval offset from pool
    const offsetIdx = Math.floor(rand() * STEP_OFFSETS.length)
    const stepIntervalOffset = STEP_OFFSETS[offsetIdx]

    // Pick bomb rate multiplier from pool
    const bombIdx = Math.floor(rand() * BOMB_MULTIPLIERS.length)
    const bombRateMultiplier = BOMB_MULTIPLIERS[bombIdx]

    configs.push({ formation, stepIntervalOffset, bombRateMultiplier })
  }

  return configs
}

// ---------------------------------------------------------------------------
// Daily result persistence
// ---------------------------------------------------------------------------

export interface DailyResult {
  wavesCleared: number
  finalScore: number
  waveResults: WaveResult[]
}

export function getDailyResult(): DailyResult | null {
  try {
    const key = getDailyKey()
    const raw = localStorage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as DailyResult
  } catch {
    return null
  }
}

export function saveDailyResult(result: DailyResult): void {
  try {
    const key = getDailyKey()
    localStorage.setItem(key, JSON.stringify(result))
  } catch {
    // ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// Emoji result row + share text
// ---------------------------------------------------------------------------

export function buildEmojiRow(waveResults: WaveResult[]): string {
  return waveResults
    .map(r => {
      if (r === 'cleared') return '👾'
      if (r === 'died') return '💀'
      return '⬛'
    })
    .join('')
}

export function buildShareText(result: DailyResult): string {
  const emoji = buildEmojiRow(result.waveResults)
  const date = new Date()
  const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return `Space Invaders Reloaded — Daily Wave ${dateStr}\n${result.wavesCleared}/10 waves | Score: ${result.finalScore}\n${emoji}\nactuallyfun.games`
}
