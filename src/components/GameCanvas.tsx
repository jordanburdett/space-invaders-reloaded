import { useEffect, useRef, useCallback, useState } from 'react'
import { GameEngine } from '../game/GameEngine.ts'
import { AudioEngine } from '../game/audio.ts'
import { CANVAS_W, CANVAS_H } from '../game/constants.ts'
import { getDailyResult, type DailyResult } from '../game/daily.ts'
import { GameScreen, GameMode } from '../game/types.ts'
import { FireButton } from './FireButton.tsx'

interface GameCanvasProps {
  onDailyComplete?: (result: DailyResult) => void
  onShowDailyResult?: () => void
}

export function GameCanvas({ onDailyComplete, onShowDailyResult }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  // AudioEngine stored in state per the established pattern (not useRef)
  const [audio] = useState(() => new AudioEngine())
  const [muted, setMuted] = useState(false)

  // Track whether game is actively playing so FireButton shows
  const [isPlaying, setIsPlaying] = useState(false)

  // Touch tracking for drag-to-move
  const touchStartXRef = useRef<number | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new GameEngine(canvas)
    engine.setAudio(audio)
    engineRef.current = engine

    // Listen for state changes to detect daily game completion
    engine.setOnStateChange(() => {
      const state = engine.getState()
      setIsPlaying(state.screen === GameScreen.PLAYING)

      if (
        state.screen === GameScreen.GAME_OVER &&
        state.mode === GameMode.DAILY
      ) {
        const result = getDailyResult()
        if (result && onDailyComplete) {
          onDailyComplete(result)
        }
      }
    })

    engine.start()

    return () => {
      engine.destroy()
      engineRef.current = null
    }
  }, [audio, onDailyComplete])

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const engine = engineRef.current
      if (!engine) return

      const state = engine.getState()

      // Gate: if user clicks Daily Wave button but already played today, show result
      if (state.screen === GameScreen.MODE_SELECT) {
        const canvas = canvasRef.current
        if (!canvas) return
        const rect = canvas.getBoundingClientRect()
        const scaleX = CANVAS_W / rect.width
        const x = (e.clientX - rect.left) * scaleX
        const scaleY = CANVAS_H / rect.height
        const y = (e.clientY - rect.top) * scaleY

        // Daily button bounds (from GameEngine drawModeSelect): x=[W/2+20, W/2+160], y=[400,444]
        const isDailyClick =
          x >= CANVAS_W / 2 + 20 && x <= CANVAS_W / 2 + 160 && y >= 400 && y <= 444

        if (isDailyClick) {
          const existing = getDailyResult()
          if (existing) {
            onShowDailyResult?.()
            return // Don't pass click through to engine
          }
        }
      }

      engine.handleClick(e.clientX, e.clientY)
    },
    [onShowDailyResult]
  )

  const handleMuteToggle = useCallback(() => {
    audio.toggleMute()
    setMuted(audio.muted)
  }, [audio])

  // Keep muted state in sync when toggled via keyboard (M key in engine)
  useEffect(() => {
    const id = setInterval(() => {
      setMuted(audio.muted)
    }, 200)
    return () => clearInterval(id)
  }, [audio])

  // Touch: drag to move cannon (delta-based)
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length > 0) {
      touchStartXRef.current = e.touches[0].clientX
    }
  }, [])

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    const engine = engineRef.current
    if (!engine || touchStartXRef.current === null) return
    if (e.touches.length === 0) return

    const currentX = e.touches[0].clientX
    const rawDelta = currentX - touchStartXRef.current
    touchStartXRef.current = currentX // reset for next move event

    // Scale delta by canvas-to-screen ratio and apply sensitivity factor
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const scaleX = CANVAS_W / rect.width
    const scaledDelta = rawDelta * scaleX * 0.8

    engine.applyTouchDelta(scaledDelta)
  }, [])

  const handleTouchEnd = useCallback(() => {
    touchStartXRef.current = null
  }, [])

  const handleFire = useCallback(() => {
    engineRef.current?.touchFire()
  }, [])

  const showFireButton = isPlaying

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onClick={handleClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        role="application"
        aria-label="Space Invaders Reloaded game canvas"
        style={{
          display: 'block',
          maxWidth: '100%',
          imageRendering: 'pixelated',
          cursor: 'default',
          touchAction: 'none',
        }}
      />
      <button
        onClick={handleMuteToggle}
        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          background: 'rgba(0,0,0,0.6)',
          color: '#E8A020',
          border: '1px solid #E8A020',
          borderRadius: 4,
          padding: '4px 8px',
          fontFamily: 'monospace',
          fontSize: 13,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        {muted ? 'UNMUTE' : 'MUTE'}
      </button>
      {showFireButton && <FireButton onFire={handleFire} />}
    </div>
  )
}
