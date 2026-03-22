// AlienType — const-object enum (erasableSyntaxOnly compatible)
export const AlienType = {
  SQUID: 'squid',
  CRAB: 'crab',
  OCTOPUS: 'octopus',
} as const
export type AlienType = (typeof AlienType)[keyof typeof AlienType]

// GameScreen — which screen is currently showing
export const GameScreen = {
  MODE_SELECT: 'mode_select',
  PLAYING: 'playing',
  GAME_OVER: 'game_over',
} as const
export type GameScreen = (typeof GameScreen)[keyof typeof GameScreen]

// GameMode
export const GameMode = {
  CLASSIC: 'classic',
  DAILY: 'daily',
} as const
export type GameMode = (typeof GameMode)[keyof typeof GameMode]

// FormationVariant — controls which aliens appear at the start of a daily wave
export const FormationVariant = {
  FULL: 'full',               // all 55 aliens (11x5)
  BOTTOM_MISSING: 'bottom-missing', // 33 aliens (11x3 — no octopuses, rows 0-2)
  SPARSE: 'sparse',           // alternating columns only (cols 0,2,4,6,8,10 — 30 aliens)
  WEDGE: 'wedge',             // outer columns only (cols 0,1,9,10 — 20 aliens)
} as const
export type FormationVariant = (typeof FormationVariant)[keyof typeof FormationVariant]

// WaveConfig — per-wave settings for Daily Challenge
export interface WaveConfig {
  formation: FormationVariant
  stepIntervalOffset: number  // ms added to base step interval (negative = faster)
  bombRateMultiplier: number  // multiplier applied to bomb drop chance
}

// WaveResult — outcome of each daily wave slot
export type WaveResult = 'cleared' | 'died' | 'unreached'

export interface Alien {
  col: number
  row: number
  type: AlienType
  alive: boolean
  animFrame: number // 0 or 1
}

export interface PlayerBullet {
  x: number
  y: number
  active: boolean
}

export interface AlienBomb {
  x: number
  y: number
  active: boolean
  phase: number // for squiggle animation
}

export interface Bunker {
  x: number        // left edge of the 48px wide bunker
  y: number        // top edge of the 32px tall bunker
  pixels: Uint8Array // 48*32 = 1536 bytes; 1=alive, 0=dead
}

export interface UFO {
  active: boolean
  x: number
  y: number
  hitScore: number   // score to award when hit (0 until computed at spawn)
  popupFrames: number // >0 while showing score popup
}

export interface GameState {
  screen: GameScreen
  mode: GameMode
  score: number
  highScore: number
  lives: number
  wave: number
  aliens: Alien[]
  formX: number // formation left edge offset (absolute canvas x of col-0)
  formY: number // formation top edge offset (absolute canvas y of row-0)
  formDir: number // 1 = right, -1 = left
  stepTimer: number // accumulated ms since last step
  stepInterval: number // current ms per step
  playerX: number
  playerBullet: PlayerBullet
  alienBombs: AlienBomb[]
  keysDown: Set<string>
  waveClearTimer: number // >0 when showing wave clear overlay
  gameOverHandled: boolean
  bunkers: Bunker[]
  ufo: UFO
  ufoTimer: number   // ms countdown until next UFO spawn
  totalShotsFired: number
  stepIntervalOffset: number              // ms offset applied to base step interval (from WaveConfig; 0 in classic mode)
  // Daily challenge fields (only used when mode === GameMode.DAILY)
  dailyWaveConfigs: WaveConfig[] | null   // pre-generated 10-wave config sequence
  waveResults: WaveResult[]               // outcome per wave slot (length 10)
  currentBombRateMultiplier: number       // from current WaveConfig (default 1.0)
}
