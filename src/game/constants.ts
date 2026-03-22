export const CANVAS_W = 800
export const CANVAS_H = 600

export const ALIEN_COLS = 11
export const ALIEN_ROWS = 5

// Spacing between alien centres
export const ALIEN_CELL_W = 48
export const ALIEN_CELL_H = 48

// Alien sprite bounding box (within cell)
export const ALIEN_W = 28
export const ALIEN_H = 20

// Formation origin when a wave starts
export const FORM_START_X = 64  // x of col-0 centre
export const FORM_START_Y = 100 // y of row-0 centre

// How many pixels to drop on edge-hit
export const FORM_DROP = 8

// Formation horizontal speed per step (pixels)
export const FORM_STEP_PX = 8

// Step interval formula constants
export const STEP_BASE_MS = 800
export const STEP_PER_ALIEN_MS = 13
export const STEP_MIN_MS = 80
// Per-wave bonus reduction applied to base
export const STEP_WAVE_REDUCTION_MS = 50

// Player
export const PLAYER_Y = 540
export const PLAYER_SPEED = 280 // px/s
export const PLAYER_W = 36
export const PLAYER_H = 22

// Player bullet
export const BULLET_SPEED = 400 // px/s
export const BULLET_W = 3
export const BULLET_H = 12

// Alien bombs
export const BOMB_SPEED = 120 // px/s
export const BOMB_W = 4
export const BOMB_H = 14
export const BOMB_MAX = 3

// Score per type
export const ALIEN_SCORE: Record<string, number> = {
  squid: 8,
  crab: 16,
  octopus: 32,
}

// Colors
export const COLOR_BG = '#1C1C1C'
export const COLOR_ALIEN = '#E8A020'
export const COLOR_PLAYER = '#7A8C3B'
export const COLOR_BULLET = '#E8A020'
export const COLOR_BOMB = '#E05050'
export const COLOR_TEXT = '#E8A020'
export const COLOR_HUD_TEXT = '#FFFFFF'
export const COLOR_SCANLINE = 'rgba(0,0,0,0.15)'

// HUD
export const HUD_FONT = 'bold 16px monospace'
export const OVERLAY_FONT = 'bold 36px monospace'

// Delta time cap (ms)
export const DT_CAP_MS = 50

// Wave clear overlay duration
export const WAVE_CLEAR_DURATION_MS = 1500

// Bunkers
export const BUNKER_COUNT = 4
export const BUNKER_W = 48
export const BUNKER_H = 32
export const BUNKER_Y = 460 // top edge y on 600px canvas
export const BUNKER_COLOR = '#4A5C2A'

// UFO mystery saucer
export const UFO_Y = 32
export const UFO_W = 40
export const UFO_H = 16
export const UFO_SPEED = 120 // px/s
export const UFO_COLOR = '#E050E0'
export const UFO_SPAWN_MIN_MS = 25000
export const UFO_SPAWN_MAX_MS = 30000
export const UFO_POPUP_FRAMES = 60
