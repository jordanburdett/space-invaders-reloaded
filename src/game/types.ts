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
}
