import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mulberry32 } from '../prng.ts'
import {
  getDailySeed,
  getDailyKey,
  generateDailyWaves,
  buildEmojiRow,
  buildShareText,
} from '../daily.ts'
import { FormationVariant } from '../types.ts'

// ---------------------------------------------------------------------------
// mulberry32 PRNG
// ---------------------------------------------------------------------------
describe('mulberry32', () => {
  it('returns values in [0, 1)', () => {
    const rand = mulberry32(12345)
    for (let i = 0; i < 100; i++) {
      const v = rand()
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(1)
    }
  })

  it('is deterministic — same seed produces same sequence', () => {
    const rand1 = mulberry32(99999)
    const rand2 = mulberry32(99999)
    for (let i = 0; i < 20; i++) {
      expect(rand1()).toBe(rand2())
    }
  })

  it('different seeds produce different sequences', () => {
    const rand1 = mulberry32(1)
    const rand2 = mulberry32(2)
    const vals1 = Array.from({ length: 5 }, () => rand1())
    const vals2 = Array.from({ length: 5 }, () => rand2())
    expect(vals1).not.toEqual(vals2)
  })
})

// ---------------------------------------------------------------------------
// getDailySeed
// ---------------------------------------------------------------------------
describe('getDailySeed', () => {
  it('produces a seed in YYYYMMDD integer format', () => {
    const seed = getDailySeed()
    // Seed should be an 8-digit number in the format YYYYMMDD
    expect(seed).toBeGreaterThan(20240101)
    expect(seed).toBeLessThan(21000101)
    // Last 2 digits should be a valid day
    const day = seed % 100
    expect(day).toBeGreaterThanOrEqual(1)
    expect(day).toBeLessThanOrEqual(31)
  })

  it('produces 20260322 for 2026-03-22', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-22T10:00:00'))
    const seed = getDailySeed()
    vi.useRealTimers()
    expect(seed).toBe(20260322)
  })

  it('produces a different seed for different days', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-22T10:00:00'))
    const seed1 = getDailySeed()
    vi.setSystemTime(new Date('2026-03-23T10:00:00'))
    const seed2 = getDailySeed()
    vi.useRealTimers()
    expect(seed1).not.toBe(seed2)
  })
})

// ---------------------------------------------------------------------------
// getDailyKey
// ---------------------------------------------------------------------------
describe('getDailyKey', () => {
  it('returns key in si-daily-YYYYMMDD format', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-22T10:00:00'))
    const key = getDailyKey()
    vi.useRealTimers()
    expect(key).toBe('si-daily-20260322')
  })
})

// ---------------------------------------------------------------------------
// generateDailyWaves
// ---------------------------------------------------------------------------
describe('generateDailyWaves', () => {
  it('generates exactly 10 wave configs', () => {
    const waves = generateDailyWaves(20260322)
    expect(waves).toHaveLength(10)
  })

  it('all formation variants are valid FormationVariant values', () => {
    const valid = Object.values(FormationVariant)
    const waves = generateDailyWaves(20260322)
    for (const w of waves) {
      expect(valid).toContain(w.formation)
    }
  })

  it('bomb rate multipliers are positive and reasonable', () => {
    const waves = generateDailyWaves(20260322)
    for (const w of waves) {
      expect(w.bombRateMultiplier).toBeGreaterThan(0)
      expect(w.bombRateMultiplier).toBeLessThanOrEqual(2)
    }
  })

  it('is deterministic — same seed produces same waves', () => {
    const waves1 = generateDailyWaves(20260322)
    const waves2 = generateDailyWaves(20260322)
    expect(JSON.stringify(waves1)).toBe(JSON.stringify(waves2))
  })

  it('different seeds produce different wave sequences', () => {
    const waves1 = generateDailyWaves(20260322)
    const waves2 = generateDailyWaves(20260323)
    expect(JSON.stringify(waves1)).not.toBe(JSON.stringify(waves2))
  })
})

// ---------------------------------------------------------------------------
// buildEmojiRow
// ---------------------------------------------------------------------------
describe('buildEmojiRow', () => {
  it('maps cleared to 👾, died to 💀, unreached to ⬛', () => {
    const row = buildEmojiRow(['cleared', 'died', 'unreached'])
    expect(row).toBe('👾💀⬛')
  })

  it('handles 10-element all-cleared rows', () => {
    const results = Array(10).fill('cleared') as ('cleared')[]
    const row = buildEmojiRow(results)
    expect(row).toBe('👾'.repeat(10))
  })

  it('handles mixed results correctly', () => {
    const results: ('cleared' | 'died' | 'unreached')[] = [
      'cleared', 'cleared', 'died', 'unreached', 'unreached',
      'cleared', 'unreached', 'unreached', 'unreached', 'unreached',
    ]
    const row = buildEmojiRow(results)
    expect(row).toBe('👾👾💀⬛⬛👾⬛⬛⬛⬛')
  })

  it('empty array returns empty string', () => {
    expect(buildEmojiRow([])).toBe('')
  })
})

// ---------------------------------------------------------------------------
// buildShareText
// ---------------------------------------------------------------------------
describe('buildShareText', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-03-22T10:00:00'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('includes wave count and score', () => {
    const result = {
      wavesCleared: 7,
      finalScore: 1234,
      waveResults: Array(10).fill('cleared') as ('cleared')[],
    }
    const text = buildShareText(result)
    expect(text).toContain('7/10 waves')
    expect(text).toContain('1234')
  })

  it('includes the emoji row', () => {
    const result = {
      wavesCleared: 3,
      finalScore: 500,
      waveResults: [
        'cleared', 'cleared', 'cleared', 'died', 'unreached',
        'unreached', 'unreached', 'unreached', 'unreached', 'unreached',
      ] as ('cleared' | 'died' | 'unreached')[],
    }
    const text = buildShareText(result)
    expect(text).toContain('👾👾👾💀⬛⬛⬛⬛⬛⬛')
  })

  it('includes the date', () => {
    const result = {
      wavesCleared: 0,
      finalScore: 0,
      waveResults: Array(10).fill('unreached') as ('unreached')[],
    }
    const text = buildShareText(result)
    expect(text).toContain('2026-03-22')
  })

  it('includes actuallyfun.games', () => {
    const result = {
      wavesCleared: 0,
      finalScore: 0,
      waveResults: Array(10).fill('unreached') as ('unreached')[],
    }
    const text = buildShareText(result)
    expect(text).toContain('actuallyfun.games')
  })
})
