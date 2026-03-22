import { useEffect, useRef, useCallback, useState } from 'react'
import { GameEngine } from '../game/GameEngine.ts'
import { AudioEngine } from '../game/audio.ts'
import { CANVAS_W, CANVAS_H } from '../game/constants.ts'

export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)
  // AudioEngine stored in state per the established pattern (not useRef)
  const [audio] = useState(() => new AudioEngine())
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new GameEngine(canvas)
    engine.setAudio(audio)
    engineRef.current = engine
    engine.start()

    return () => {
      engine.destroy()
      engineRef.current = null
    }
  }, [audio])

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    engineRef.current?.handleClick(e.clientX, e.clientY)
  }, [])

  const handleMuteToggle = useCallback(() => {
    audio.toggleMute()
    setMuted(audio.muted)
  }, [audio])

  // Keep muted state in sync when toggled via keyboard (M key in engine)
  // The engine calls audio.toggleMute() directly; we read the flag periodically
  // via a simple interval so the button reflects the current state.
  useEffect(() => {
    const id = setInterval(() => {
      setMuted(audio.muted)
    }, 200)
    return () => clearInterval(id)
  }, [audio])

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        onClick={handleClick}
        role="application"
        aria-label="Space Invaders Reloaded game canvas"
        style={{
          display: 'block',
          maxWidth: '100%',
          imageRendering: 'pixelated',
          cursor: 'default',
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
    </div>
  )
}
