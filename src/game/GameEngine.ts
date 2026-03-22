import {
  CANVAS_W,
  CANVAS_H,
  PLAYER_Y,
  PLAYER_SPEED,
  PLAYER_W,
  PLAYER_H,
  BULLET_SPEED,
  BULLET_W,
  BULLET_H,
  BOMB_SPEED,
  BOMB_W,
  BOMB_H,
  BOMB_MAX,
  ALIEN_W,
  ALIEN_H,
  ALIEN_SCORE,
  FORM_STEP_PX,
  FORM_DROP,
  DT_CAP_MS,
  WAVE_CLEAR_DURATION_MS,
  COLOR_BG,
  COLOR_ALIEN,
  COLOR_PLAYER,
  COLOR_BULLET,
  COLOR_BOMB,
  COLOR_TEXT,
  COLOR_HUD_TEXT,
  OVERLAY_FONT,
  HUD_FONT,
  BUNKER_W,
  BUNKER_H,
  BUNKER_COLOR,
  UFO_Y,
  UFO_W,
  UFO_H,
  UFO_SPEED,
  UFO_COLOR,
  UFO_SPAWN_MIN_MS,
  UFO_SPAWN_MAX_MS,
  UFO_POPUP_FRAMES,
  STEP_MIN_MS,
} from './constants.ts'
import {
  createFormation,
  createFormationFromVariant,
  countAlive,
  computeStepInterval,
  checkFormationEdge,
  getBottomAliens,
  alienCanvasX,
  alienCanvasY,
  shuffleArray,
  formationOriginForWave,
  getFormationBounds,
} from './formation.ts'
import { AlienType, GameScreen, GameMode, type GameState, type WaveConfig, type WaveResult } from './types.ts'
import { generateDailyWaves, getDailySeed, saveDailyResult, type DailyResult } from './daily.ts'
import { createBunkers, bunkerAABBTest, hitTestBunker, carveCrater } from './bunkers.ts'
import type { AudioEngine } from './audio.ts'

// ---------------------------------------------------------------------------
// Pixel-art sprite definitions (7×5 grid, 1=filled, 0=empty)
// Each alien has 2 frames
// ---------------------------------------------------------------------------

const SQUID_FRAMES: number[][][] = [
  // frame 0
  [
    [0, 0, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 0],
    [1, 1, 0, 1, 0, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 0, 0, 0, 1, 0],
  ],
  // frame 1
  [
    [0, 0, 1, 1, 1, 0, 0],
    [0, 1, 1, 1, 1, 1, 0],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0, 0, 1],
  ],
]

const CRAB_FRAMES: number[][][] = [
  // frame 0
  [
    [0, 1, 0, 0, 0, 1, 0],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 0, 0, 0, 0, 0, 1],
  ],
  // frame 1
  [
    [0, 1, 0, 0, 0, 1, 0],
    [0, 0, 1, 1, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 1, 1, 0, 1],
    [0, 1, 0, 0, 0, 1, 0],
  ],
]

const OCTOPUS_FRAMES: number[][][] = [
  // frame 0
  [
    [0, 0, 1, 1, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 0, 0, 0, 1, 0],
  ],
  // frame 1
  [
    [0, 0, 1, 1, 1, 0, 0],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 0, 1, 0, 1, 0, 1],
  ],
]

const FRAMES_BY_TYPE: Record<AlienType, number[][][]> = {
  squid: SQUID_FRAMES,
  crab: CRAB_FRAMES,
  octopus: OCTOPUS_FRAMES,
}

const PLAYER_SPRITE: number[][] = [
  [0, 0, 0, 1, 0, 0, 0],
  [0, 1, 1, 1, 1, 1, 0],
  [1, 1, 1, 1, 1, 1, 1],
]

// ---------------------------------------------------------------------------
// AABB collision
// ---------------------------------------------------------------------------

export function aabbOverlap(
  ax: number, ay: number, aw: number, ah: number,
  bx: number, by: number, bw: number, bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}

// ---------------------------------------------------------------------------
// UFO score formula (pure, exported for testing)
// ---------------------------------------------------------------------------

export function computeUfoScore(shotsFired: number): number {
  if (shotsFired % 16 === 7) return 300
  const pick = Math.floor(Math.random() * 3)
  return [50, 100, 150][pick]
}

// ---------------------------------------------------------------------------
// GameEngine
// ---------------------------------------------------------------------------

export class GameEngine {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private scanlineCanvas: HTMLCanvasElement
  private state: GameState
  private rafId: number | null = null
  private lastTime: number | null = null
  private onStateChange: (() => void) | null = null
  private onDailyCompleteCallback: ((result: DailyResult) => void) | null = null
  private audio: AudioEngine | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Cannot get 2d context')
    this.ctx = ctx

    this.scanlineCanvas = this.buildScanlineCanvas()
    this.state = this.buildInitialState()
    this.attachInput()
  }

  setAudio(audio: AudioEngine) {
    this.audio = audio
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  setOnStateChange(cb: () => void) {
    this.onStateChange = cb
  }

  setOnDailyComplete(cb: (result: DailyResult) => void) {
    this.onDailyCompleteCallback = cb
  }

  getState(): GameState {
    return this.state
  }

  start() {
    if (this.rafId !== null) return
    this.lastTime = null
    this.rafId = requestAnimationFrame(this.loop)
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  startGame(mode: GameMode) {
    let dailyWaveConfigs: WaveConfig[] | null = null
    let waveResults: WaveResult[] = []

    if (mode === GameMode.DAILY) {
      const seed = getDailySeed()
      dailyWaveConfigs = generateDailyWaves(seed)
      waveResults = Array(10).fill('unreached') as WaveResult[]
    }

    this.state = {
      ...this.state,
      screen: GameScreen.PLAYING,
      mode,
      score: 0,
      lives: 3,
      wave: 1,
      totalShotsFired: 0,
      dailyWaveConfigs,
      waveResults,
      currentBombRateMultiplier: dailyWaveConfigs ? dailyWaveConfigs[0].bombRateMultiplier : 1.0,
      ...this.buildWaveState(1, dailyWaveConfigs ? dailyWaveConfigs[0] : null),
    }
    this.notifyChange()
  }

  restartGame() {
    this.startGame(this.state.mode)
  }

  goToMenu() {
    this.state.screen = GameScreen.MODE_SELECT
    this.notifyChange()
  }

  destroy() {
    this.stop()
    this.detachInput()
  }

  // -------------------------------------------------------------------------
  // State builders
  // -------------------------------------------------------------------------

  private buildInitialState(): GameState {
    const highScore = this.loadHighScore()
    return {
      screen: GameScreen.MODE_SELECT,
      mode: GameMode.CLASSIC,
      score: 0,
      highScore,
      lives: 3,
      wave: 1,
      aliens: createFormation(),
      formX: formationOriginForWave().x,
      formY: formationOriginForWave().y,
      formDir: 1,
      stepTimer: 0,
      stepInterval: computeStepInterval(55, 1),
      playerX: CANVAS_W / 2,
      playerBullet: { x: 0, y: 0, active: false },
      alienBombs: [],
      keysDown: new Set(),
      waveClearTimer: 0,
      gameOverHandled: false,
      bunkers: createBunkers(),
      ufo: { active: false, x: 0, y: UFO_Y, hitScore: 0, popupFrames: 0 },
      ufoTimer: this.randomUfoDelay(),
      totalShotsFired: 0,
      stepIntervalOffset: 0,
      dailyWaveConfigs: null,
      waveResults: [],
      currentBombRateMultiplier: 1.0,
    }
  }

  private buildWaveState(wave: number, waveConfig: WaveConfig | null = null): Partial<GameState> {
    const aliens = waveConfig
      ? createFormationFromVariant(waveConfig.formation)
      : createFormation()
    const aliveCount = countAlive(aliens)
    const origin = formationOriginForWave()
    const stepIntervalOffset = waveConfig ? waveConfig.stepIntervalOffset : 0
    const baseInterval = computeStepInterval(aliveCount, wave)
    const stepInterval = Math.max(STEP_MIN_MS, baseInterval + stepIntervalOffset)

    return {
      wave,
      aliens,
      formX: origin.x,
      formY: origin.y,
      formDir: 1,
      stepTimer: 0,
      stepInterval,
      stepIntervalOffset,
      playerBullet: { x: 0, y: 0, active: false },
      alienBombs: [],
      waveClearTimer: 0,
      gameOverHandled: false,
      bunkers: createBunkers(),
      currentBombRateMultiplier: waveConfig ? waveConfig.bombRateMultiplier : 1.0,
    }
  }

  private randomUfoDelay(): number {
    return UFO_SPAWN_MIN_MS + Math.random() * (UFO_SPAWN_MAX_MS - UFO_SPAWN_MIN_MS)
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private boundKeyDown: (e: KeyboardEvent) => void = () => {}
  private boundKeyUp: (e: KeyboardEvent) => void = () => {}

  private attachInput() {
    this.boundKeyDown = (e: KeyboardEvent) => {
      this.state.keysDown.add(e.code)
      if (e.code === 'Space' || e.code === 'KeyZ') {
        e.preventDefault()
        this.tryFire()
      }
      if (e.code === 'KeyM') {
        this.audio?.toggleMute()
        this.notifyChange()
      }
      if (e.code === 'Enter' && this.state.screen === GameScreen.GAME_OVER) {
        this.restartGame()
      }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault()
      }
    }
    this.boundKeyUp = (e: KeyboardEvent) => {
      this.state.keysDown.delete(e.code)
    }
    window.addEventListener('keydown', this.boundKeyDown)
    window.addEventListener('keyup', this.boundKeyUp)
  }

  private detachInput() {
    window.removeEventListener('keydown', this.boundKeyDown)
    window.removeEventListener('keyup', this.boundKeyUp)
  }

  private tryFire() {
    if (this.state.screen !== GameScreen.PLAYING) return
    if (this.state.waveClearTimer > 0) return
    if (!this.state.playerBullet.active) {
      this.state.totalShotsFired++
      this.state.playerBullet = {
        x: this.state.playerX,
        y: PLAYER_Y - PLAYER_H / 2 - BULLET_H,
        active: true,
      }
      this.audio?.playShoot()
    }
  }

  // -------------------------------------------------------------------------
  // RAF loop
  // -------------------------------------------------------------------------

  private loop = (timestamp: number) => {
    if (this.lastTime === null) this.lastTime = timestamp
    const rawDt = timestamp - this.lastTime
    this.lastTime = timestamp
    const dt = Math.min(rawDt, DT_CAP_MS)

    if (this.state.screen === GameScreen.PLAYING) {
      this.update(dt)
    }
    this.draw()

    this.rafId = requestAnimationFrame(this.loop)
  }

  // -------------------------------------------------------------------------
  // Update
  // -------------------------------------------------------------------------

  private update(dt: number) {
    const s = this.state

    // Wave clear pause
    if (s.waveClearTimer > 0) {
      s.waveClearTimer -= dt
      if (s.waveClearTimer <= 0) {
        s.waveClearTimer = 0
        // In daily mode: check if we've completed all 10 waves
        if (s.mode === GameMode.DAILY && s.dailyWaveConfigs) {
          const currentWaveIndex = s.wave - 1
          if (currentWaveIndex < 10) {
            s.waveResults[currentWaveIndex] = 'cleared'
          }
          // If wave 10 cleared, trigger game over (win state)
          if (s.wave >= 10) {
            this.saveDailyResultAndTrigger()
            return
          }
        }

        // Start next wave
        const nextWave = s.wave + 1
        let nextWaveConfig: WaveConfig | null = null
        if (s.mode === GameMode.DAILY && s.dailyWaveConfigs) {
          const nextIndex = nextWave - 1
          if (nextIndex < s.dailyWaveConfigs.length) {
            nextWaveConfig = s.dailyWaveConfigs[nextIndex]
          }
        }
        const ws = this.buildWaveState(nextWave, nextWaveConfig)
        Object.assign(s, ws)
      }
      return
    }

    this.updatePlayer(dt)
    this.updatePlayerBullet(dt)
    this.updateFormation(dt)
    this.updateAlienBombs(dt)
    this.updateUfo(dt)
    this.checkCollisions()
    this.checkGameOver()
  }

  private updatePlayer(dt: number) {
    const s = this.state
    const keys = s.keysDown
    const dx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
               (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0)
    if (dx !== 0) {
      s.playerX = Math.max(PLAYER_W / 2, Math.min(CANVAS_W - PLAYER_W / 2,
        s.playerX + dx * PLAYER_SPEED * (dt / 1000)
      ))
    }
  }

  private updatePlayerBullet(dt: number) {
    const b = this.state.playerBullet
    if (!b.active) return
    b.y -= BULLET_SPEED * (dt / 1000)
    if (b.y + BULLET_H < 0) {
      b.active = false
    }
  }

  private updateFormation(dt: number) {
    const s = this.state
    const alive = s.aliens.filter(a => a.alive)
    if (alive.length === 0) return

    // Update step interval based on alive count, preserving the wave's speed offset
    s.stepInterval = Math.max(STEP_MIN_MS, computeStepInterval(alive.length, s.wave) + s.stepIntervalOffset)
    s.stepTimer += dt

    if (s.stepTimer >= s.stepInterval) {
      s.stepTimer -= s.stepInterval

      // Toggle anim frames for all alive aliens
      for (const a of s.aliens) {
        if (a.alive) a.animFrame = a.animFrame === 0 ? 1 : 0
      }

      // Check edge BEFORE moving
      if (checkFormationEdge(s.aliens, s.formX, s.formDir)) {
        s.formY += FORM_DROP
        s.formDir *= -1
      } else {
        s.formX += s.formDir * FORM_STEP_PX
      }

      // Alien march beat
      this.audio?.playAlienStep()

      // Drop bombs
      this.dropBombs()
    }
  }

  private dropBombs() {
    const s = this.state
    const activeBombs = s.alienBombs.filter(b => b.active).length
    if (activeBombs >= BOMB_MAX) return

    const eligible = getBottomAliens(s.aliens)
    if (eligible.length === 0) return

    // Apply bomb rate multiplier: higher values increase drop chance
    // Multiplier < 1 reduces drop probability, > 1 increases it
    const dropChance = Math.min(1.0, 0.6 * s.currentBombRateMultiplier)
    if (Math.random() > dropChance) return

    const shuffled = shuffleArray([...eligible])
    const count = Math.floor(Math.random() * 3) + 1
    let dropped = 0

    for (const candidate of shuffled) {
      if (activeBombs + dropped >= BOMB_MAX) break
      if (dropped >= count) break

      const a = s.aliens[candidate.index]
      const cx = alienCanvasX(a.col, s.formX)
      const cy = alienCanvasY(a.row, s.formY)

      s.alienBombs.push({
        x: cx,
        y: cy + ALIEN_H / 2,
        active: true,
        phase: Math.random() * Math.PI * 2,
      })
      dropped++
    }
  }

  private updateAlienBombs(dt: number) {
    const s = this.state
    for (const bomb of s.alienBombs) {
      if (!bomb.active) continue
      bomb.y += BOMB_SPEED * (dt / 1000)
      bomb.phase += dt * 0.02
      if (bomb.y > CANVAS_H + BOMB_H) {
        bomb.active = false
      }
    }
    // Clean inactive
    s.alienBombs = s.alienBombs.filter(b => b.active)
  }

  private updateUfo(dt: number) {
    const s = this.state

    // Count down popup
    if (s.ufo.popupFrames > 0) {
      s.ufo.popupFrames--
    }

    if (s.ufo.active) {
      s.ufo.x += UFO_SPEED * (dt / 1000)
      if (s.ufo.x > CANVAS_W + UFO_W) {
        // Flew off right edge — despawn without scoring
        s.ufo.active = false
        s.ufoTimer = this.randomUfoDelay()
      }
    } else if (s.ufo.popupFrames <= 0) {
      // Count down to next spawn
      s.ufoTimer -= dt
      if (s.ufoTimer <= 0) {
        s.ufo.active = true
        s.ufo.x = -UFO_W
        s.ufo.y = UFO_Y
        s.ufo.hitScore = 0
        s.ufo.popupFrames = 0
        s.ufoTimer = this.randomUfoDelay()
      }
    }
  }

  // Compute UFO score based on shot count at time of kill
  private computeUfoScore(): number {
    return computeUfoScore(this.state.totalShotsFired)
  }

  private checkCollisions() {
    const s = this.state

    // Player bullet vs UFO
    if (s.playerBullet.active && s.ufo.active) {
      const bx = s.playerBullet.x - BULLET_W / 2
      const by = s.playerBullet.y
      if (aabbOverlap(bx, by, BULLET_W, BULLET_H, s.ufo.x, s.ufo.y, UFO_W, UFO_H)) {
        const pts = this.computeUfoScore()
        s.score += pts
        if (s.score > s.highScore) {
          s.highScore = s.score
          this.saveHighScore(s.highScore)
        }
        s.ufo.hitScore = pts
        s.ufo.popupFrames = UFO_POPUP_FRAMES
        s.ufo.active = false
        s.playerBullet.active = false
        s.ufoTimer = this.randomUfoDelay()
        this.audio?.playUfoHit()
      }
    }

    // Player bullet vs aliens
    if (s.playerBullet.active) {
      const bx = s.playerBullet.x - BULLET_W / 2
      const by = s.playerBullet.y

      // Check bunker first — bullet stops on live bunker pixel
      if (bunkerAABBTest(s.bunkers, bx, by, BULLET_W, BULLET_H) >= 0) {
        // Precise pixel check — use bullet centre
        const hit = hitTestBunker(s.bunkers, s.playerBullet.x, s.playerBullet.y)
        if (!hit) {
          // Try bullet tip
          const hitTip = hitTestBunker(s.bunkers, s.playerBullet.x, by)
          if (hitTip) {
            const b = s.bunkers[hitTip.bunkerIndex]
            const lx = Math.floor(s.playerBullet.x - b.x)
            const ly = Math.floor(by - b.y)
            carveCrater(b, lx, ly, 5, 5)
            s.playerBullet.active = false
          }
        } else {
          const b = s.bunkers[hit.bunkerIndex]
          const lx = Math.floor(s.playerBullet.x - b.x)
          const ly = Math.floor(s.playerBullet.y - b.y)
          carveCrater(b, lx, ly, 5, 5)
          s.playerBullet.active = false
        }
      }
    }

    if (s.playerBullet.active) {
      const bx = s.playerBullet.x - BULLET_W / 2
      const by = s.playerBullet.y
      for (const a of s.aliens) {
        if (!a.alive) continue
        const ax = alienCanvasX(a.col, s.formX) - ALIEN_W / 2
        const ay = alienCanvasY(a.row, s.formY) - ALIEN_H / 2
        if (aabbOverlap(bx, by, BULLET_W, BULLET_H, ax, ay, ALIEN_W, ALIEN_H)) {
          a.alive = false
          s.playerBullet.active = false
          s.score += ALIEN_SCORE[a.type] ?? 0
          if (s.score > s.highScore) {
            s.highScore = s.score
            this.saveHighScore(s.highScore)
          }
          this.audio?.playAlienDeath()

          // Check wave clear
          const alive = s.aliens.filter(x => x.alive)
          if (alive.length === 0) {
            s.waveClearTimer = WAVE_CLEAR_DURATION_MS
            this.audio?.playWaveClear()
          }
          break
        }
      }
    }

    // Alien bombs vs bunkers — erode from top, bomb continues
    for (const bomb of s.alienBombs) {
      if (!bomb.active) continue
      const bx = bomb.x - BOMB_W / 2
      const by = bomb.y - BOMB_H / 2
      if (bunkerAABBTest(s.bunkers, bx, by, BOMB_W, BOMB_H) >= 0) {
        const hit = hitTestBunker(s.bunkers, bomb.x, bomb.y - BOMB_H / 2)
        if (hit) {
          const b = s.bunkers[hit.bunkerIndex]
          const lx = Math.floor(bomb.x - b.x)
          const ly = Math.floor((bomb.y - BOMB_H / 2) - b.y)
          carveCrater(b, lx, ly, 3, 3)
          // bomb continues (does NOT despawn)
        }
      }
    }

    // Alien bombs vs player
    const px = s.playerX - PLAYER_W / 2
    const py = PLAYER_Y - PLAYER_H / 2
    for (const bomb of s.alienBombs) {
      if (!bomb.active) continue
      const bx = bomb.x - BOMB_W / 2
      const by = bomb.y - BOMB_H / 2
      if (aabbOverlap(bx, by, BOMB_W, BOMB_H, px, py, PLAYER_W, PLAYER_H)) {
        bomb.active = false
        s.lives -= 1
        this.audio?.playPlayerDeath()
        if (s.lives <= 0) {
          this.triggerGameOver()
          return
        }
        // Brief invincibility not required per spec; just continue
      }
    }
  }

  private checkGameOver() {
    const s = this.state
    if (s.gameOverHandled) return

    // Formation reached player row
    const alive = s.aliens.filter(a => a.alive)
    if (alive.length === 0) return // wave clear handled elsewhere

    const { minCol, maxCol } = getFormationBounds(s.aliens)
    if (minCol > maxCol) return // no alive aliens

    // Find lowest alive row
    let maxRow = -1
    for (const a of s.aliens) {
      if (a.alive && a.row > maxRow) maxRow = a.row
    }

    const bottomY = alienCanvasY(maxRow, s.formY) + ALIEN_H / 2
    if (bottomY >= PLAYER_Y - PLAYER_H / 2) {
      this.triggerGameOver()
    }
  }

  private triggerGameOver() {
    const s = this.state
    if (s.gameOverHandled) return
    s.gameOverHandled = true
    s.lives = Math.max(0, s.lives)
    if (s.score > s.highScore) {
      s.highScore = s.score
      this.saveHighScore(s.highScore)
    }
    // In daily mode, record that the current wave was died-on
    if (s.mode === GameMode.DAILY) {
      const currentWaveIndex = s.wave - 1
      if (currentWaveIndex >= 0 && currentWaveIndex < 10) {
        s.waveResults[currentWaveIndex] = 'died'
      }
      this.saveDailyResultAndTrigger()
      return
    }
    s.screen = GameScreen.GAME_OVER
    this.notifyChange()
  }

  private saveDailyResultAndTrigger() {
    const s = this.state
    s.gameOverHandled = true
    if (s.score > s.highScore) {
      s.highScore = s.score
      this.saveHighScore(s.highScore)
    }
    const wavesCleared = s.waveResults.filter(r => r === 'cleared').length
    const result: DailyResult = {
      wavesCleared,
      finalScore: s.score,
      waveResults: [...s.waveResults],
    }
    saveDailyResult(result)
    this.onDailyCompleteCallback?.(result)
    s.screen = GameScreen.GAME_OVER
    this.notifyChange()
  }

  // Public accessor for daily wave results (used by result card component)
  getWaveResults(): WaveResult[] {
    return this.state.waveResults
  }

  // Public method to add a touch-based delta to player position
  applyTouchDelta(delta: number) {
    if (this.state.screen !== GameScreen.PLAYING) return
    if (this.state.waveClearTimer > 0) return
    this.state.playerX = Math.max(
      PLAYER_W / 2,
      Math.min(CANVAS_W - PLAYER_W / 2, this.state.playerX + delta)
    )
  }

  // Public method to fire from touch controls
  touchFire() {
    this.tryFire()
  }

  // -------------------------------------------------------------------------
  // localStorage
  // -------------------------------------------------------------------------

  private loadHighScore(): number {
    try {
      const v = localStorage.getItem('si_highscore')
      return v ? parseInt(v, 10) : 0
    } catch {
      return 0
    }
  }

  private saveHighScore(score: number) {
    try {
      localStorage.setItem('si_highscore', String(score))
    } catch {
      // ignore
    }
  }

  // -------------------------------------------------------------------------
  // Scanline canvas
  // -------------------------------------------------------------------------

  private buildScanlineCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.width = CANVAS_W
    c.height = CANVAS_H
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'
      for (let y = 0; y < CANVAS_H; y += 2) {
        ctx.fillRect(0, y, CANVAS_W, 1)
      }
    }
    return c
  }

  // -------------------------------------------------------------------------
  // Draw
  // -------------------------------------------------------------------------

  private draw() {
    const ctx = this.ctx
    const s = this.state

    // Background
    ctx.fillStyle = COLOR_BG
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

    if (s.screen === GameScreen.MODE_SELECT) {
      this.drawModeSelect()
    } else if (s.screen === GameScreen.PLAYING) {
      this.drawGame()
    } else if (s.screen === GameScreen.GAME_OVER) {
      this.drawGameOver()
    }

    // Scanline overlay (always on top)
    ctx.globalAlpha = 1.0 // scanline canvas already has baked alpha
    ctx.drawImage(this.scanlineCanvas, 0, 0)
  }

  private drawModeSelect() {
    const ctx = this.ctx
    ctx.fillStyle = COLOR_TEXT
    ctx.font = 'bold 48px monospace'
    ctx.textAlign = 'center'
    ctx.fillText('SPACE INVADERS', CANVAS_W / 2, 140)
    ctx.font = 'bold 24px monospace'
    ctx.fillText('RELOADED', CANVAS_W / 2, 180)

    // Show alien score table
    this.drawAlienSprite(AlienType.SQUID, 0, CANVAS_W / 2 - 100, 260)
    ctx.font = HUD_FONT
    ctx.fillStyle = COLOR_HUD_TEXT
    ctx.textAlign = 'left'
    ctx.fillText('= 8 PTS', CANVAS_W / 2 - 70, 267)

    this.drawAlienSprite(AlienType.CRAB, 0, CANVAS_W / 2 - 100, 300)
    ctx.fillText('= 16 PTS', CANVAS_W / 2 - 70, 307)

    this.drawAlienSprite(AlienType.OCTOPUS, 0, CANVAS_W / 2 - 100, 340)
    ctx.fillText('= 32 PTS', CANVAS_W / 2 - 70, 347)

    ctx.textAlign = 'center'
    ctx.font = 'bold 20px monospace'
    ctx.fillStyle = COLOR_TEXT

    // Classic button highlight
    ctx.strokeStyle = COLOR_TEXT
    ctx.lineWidth = 2
    ctx.strokeRect(CANVAS_W / 2 - 120, 400, 100, 44)
    ctx.fillText('CLASSIC', CANVAS_W / 2 - 70, 428)

    ctx.strokeRect(CANVAS_W / 2 + 20, 400, 140, 44)
    ctx.fillText('DAILY WAVE', CANVAS_W / 2 + 90, 428)

    ctx.font = '14px monospace'
    ctx.fillStyle = '#888'
    ctx.fillText('Arrow Keys / A-D to move   Z / Space to fire', CANVAS_W / 2, 500)
    ctx.fillText('Click a mode to begin', CANVAS_W / 2, 530)
  }

  private drawGame() {
    this.drawHUD()
    this.drawBunkers()
    this.drawUfo()
    this.drawAliens()
    this.drawPlayer()
    this.drawPlayerBullet()
    this.drawAlienBombs()

    if (this.state.waveClearTimer > 0) {
      this.drawWaveClearOverlay()
    }
  }

  private drawBunkers() {
    const ctx = this.ctx
    ctx.fillStyle = BUNKER_COLOR
    for (const bunker of this.state.bunkers) {
      for (let row = 0; row < BUNKER_H; row++) {
        for (let col = 0; col < BUNKER_W; col++) {
          if (bunker.pixels[row * BUNKER_W + col]) {
            ctx.fillRect(bunker.x + col, bunker.y + row, 1, 1)
          }
        }
      }
    }
  }

  private drawUfo() {
    const ctx = this.ctx
    const s = this.state

    if (s.ufo.active) {
      // Draw a simple UFO sprite: dome + saucer body
      ctx.fillStyle = UFO_COLOR
      // Body (wide oval)
      ctx.fillRect(s.ufo.x + 4, s.ufo.y + UFO_H / 2, UFO_W - 8, UFO_H / 2)
      // Dome (narrower, top half)
      ctx.fillRect(s.ufo.x + 12, s.ufo.y, UFO_W - 24, UFO_H / 2)
      // Decorative lights
      ctx.fillStyle = '#FF80FF'
      ctx.fillRect(s.ufo.x + 8, s.ufo.y + UFO_H / 2 + 2, 4, 3)
      ctx.fillRect(s.ufo.x + UFO_W / 2 - 2, s.ufo.y + UFO_H / 2 + 2, 4, 3)
      ctx.fillRect(s.ufo.x + UFO_W - 12, s.ufo.y + UFO_H / 2 + 2, 4, 3)
    }

    // Score popup after UFO hit
    if (!s.ufo.active && s.ufo.popupFrames > 0) {
      ctx.fillStyle = UFO_COLOR
      ctx.font = 'bold 14px monospace'
      ctx.textAlign = 'center'
      // Show at the approximate position where the UFO was hit
      ctx.fillText(`${s.ufo.hitScore}`, s.ufo.x + UFO_W / 2, s.ufo.y + UFO_H)
    }
  }

  private drawHUD() {
    const ctx = this.ctx
    const s = this.state

    ctx.fillStyle = COLOR_HUD_TEXT
    ctx.font = HUD_FONT
    ctx.textAlign = 'left'
    ctx.fillText(`SCORE: ${s.score}`, 16, 24)

    ctx.textAlign = 'center'
    ctx.fillText(`HI: ${s.highScore}`, CANVAS_W / 2, 24)

    ctx.textAlign = 'right'
    ctx.fillText(`WAVE: ${s.wave}`, CANVAS_W - 16, 24)

    // Lives as cannon icons
    ctx.textAlign = 'left'
    for (let i = 0; i < s.lives; i++) {
      this.drawPlayerIcon(20 + i * 36, CANVAS_H - 20)
    }

    // Bottom border line
    ctx.strokeStyle = COLOR_ALIEN
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, CANVAS_H - 40)
    ctx.lineTo(CANVAS_W, CANVAS_H - 40)
    ctx.stroke()
  }

  private drawAliens() {
    const s = this.state
    for (const a of s.aliens) {
      if (!a.alive) continue
      const cx = alienCanvasX(a.col, s.formX)
      const cy = alienCanvasY(a.row, s.formY)
      this.drawAlienSprite(a.type, a.animFrame, cx, cy)
    }
  }

  private drawAlienSprite(
    type: AlienType,
    frame: number,
    cx: number,
    cy: number
  ) {
    const ctx = this.ctx
    const frames = FRAMES_BY_TYPE[type]
    const grid = frames[frame] ?? frames[0]
    const rows = grid.length
    const cols = grid[0].length
    const pw = Math.floor(ALIEN_W / cols)
    const ph = Math.floor(ALIEN_H / rows)
    const offX = cx - Math.floor((cols * pw) / 2)
    const offY = cy - Math.floor((rows * ph) / 2)

    ctx.fillStyle = COLOR_ALIEN
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) {
          ctx.fillRect(offX + c * pw, offY + r * ph, pw, ph)
        }
      }
    }
  }

  private drawPlayer() {
    const ctx = this.ctx
    const s = this.state
    const cx = s.playerX
    const cy = PLAYER_Y
    const grid = PLAYER_SPRITE
    const rows = grid.length
    const cols = grid[0].length
    const pw = Math.floor(PLAYER_W / cols)
    const ph = Math.floor(PLAYER_H / rows)
    const offX = cx - Math.floor((cols * pw) / 2)
    const offY = cy - Math.floor((rows * ph) / 2)

    ctx.fillStyle = COLOR_PLAYER
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) {
          ctx.fillRect(offX + c * pw, offY + r * ph, pw, ph)
        }
      }
    }
  }

  private drawPlayerIcon(x: number, y: number) {
    const ctx = this.ctx
    const grid = PLAYER_SPRITE
    const rows = grid.length
    const cols = grid[0].length
    const pw = 3
    const ph = 2
    const offX = x - Math.floor((cols * pw) / 2)
    const offY = y - Math.floor((rows * ph) / 2)
    ctx.fillStyle = COLOR_PLAYER
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) {
          ctx.fillRect(offX + c * pw, offY + r * ph, pw, ph)
        }
      }
    }
  }

  private drawPlayerBullet() {
    const b = this.state.playerBullet
    if (!b.active) return
    const ctx = this.ctx
    ctx.fillStyle = COLOR_BULLET
    ctx.fillRect(b.x - BULLET_W / 2, b.y, BULLET_W, BULLET_H)
  }

  private drawAlienBombs() {
    const ctx = this.ctx
    ctx.fillStyle = COLOR_BOMB
    for (const bomb of this.state.alienBombs) {
      if (!bomb.active) continue
      // Squiggly bomb: 3 segments alternating left/right
      const segH = Math.floor(BOMB_H / 3)
      for (let seg = 0; seg < 3; seg++) {
        const xOff = (seg % 2 === 0) ? -1 : 1
        ctx.fillRect(
          bomb.x - BOMB_W / 2 + xOff,
          bomb.y + seg * segH,
          BOMB_W,
          segH
        )
      }
    }
  }

  private drawWaveClearOverlay() {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
    ctx.fillStyle = COLOR_TEXT
    ctx.font = OVERLAY_FONT
    ctx.textAlign = 'center'
    ctx.fillText('WAVE CLEAR!', CANVAS_W / 2, CANVAS_H / 2)
    ctx.font = '20px monospace'
    ctx.fillText(`Wave ${this.state.wave} completed`, CANVAS_W / 2, CANVAS_H / 2 + 50)
  }

  private drawGameOver() {
    const ctx = this.ctx
    const s = this.state

    ctx.fillStyle = COLOR_TEXT
    ctx.font = OVERLAY_FONT
    ctx.textAlign = 'center'
    ctx.fillText('GAME OVER', CANVAS_W / 2, 160)

    ctx.font = 'bold 24px monospace'
    ctx.fillStyle = COLOR_HUD_TEXT
    ctx.fillText(`SCORE: ${s.score}`, CANVAS_W / 2, 240)
    ctx.fillText(`HIGH SCORE: ${s.highScore}`, CANVAS_W / 2, 280)

    // Buttons
    ctx.strokeStyle = COLOR_TEXT
    ctx.lineWidth = 2
    ctx.fillStyle = COLOR_TEXT
    ctx.font = 'bold 18px monospace'

    ctx.strokeRect(CANVAS_W / 2 - 130, 340, 120, 44)
    ctx.fillText('PLAY AGAIN', CANVAS_W / 2 - 70, 368)

    ctx.strokeRect(CANVAS_W / 2 + 10, 340, 100, 44)
    ctx.fillText('MENU', CANVAS_W / 2 + 60, 368)

    ctx.font = '14px monospace'
    ctx.fillStyle = '#888'
    ctx.fillText('Click a button or press Enter to play again', CANVAS_W / 2, 440)
  }

  // -------------------------------------------------------------------------
  // Click handling (used by GameCanvas component)
  // -------------------------------------------------------------------------

  handleClick(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect()
    const scaleX = CANVAS_W / rect.width
    const scaleY = CANVAS_H / rect.height
    const x = (clientX - rect.left) * scaleX
    const y = (clientY - rect.top) * scaleY

    const s = this.state

    if (s.screen === GameScreen.MODE_SELECT) {
      // Classic button: x=[W/2-120, W/2-20], y=[400,444]
      if (x >= CANVAS_W / 2 - 120 && x <= CANVAS_W / 2 - 20 && y >= 400 && y <= 444) {
        this.startGame(GameMode.CLASSIC)
      }
      // Daily button: x=[W/2+20, W/2+160], y=[400,444]
      if (x >= CANVAS_W / 2 + 20 && x <= CANVAS_W / 2 + 160 && y >= 400 && y <= 444) {
        this.startGame(GameMode.DAILY)
      }
    } else if (s.screen === GameScreen.GAME_OVER) {
      // Play Again: x=[W/2-130, W/2-10], y=[340,384]
      if (x >= CANVAS_W / 2 - 130 && x <= CANVAS_W / 2 - 10 && y >= 340 && y <= 384) {
        this.restartGame()
      }
      // Menu: x=[W/2+10, W/2+110], y=[340,384]
      if (x >= CANVAS_W / 2 + 10 && x <= CANVAS_W / 2 + 110 && y >= 340 && y <= 384) {
        this.goToMenu()
      }
    }
  }

  private notifyChange() {
    this.onStateChange?.()
  }
}
