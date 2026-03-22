import { useEffect, useRef, useCallback } from 'react'
import { GameEngine } from '../game/GameEngine.ts'
import { CANVAS_W, CANVAS_H } from '../game/constants.ts'

export function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<GameEngine | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new GameEngine(canvas)
    engineRef.current = engine
    engine.start()

    return () => {
      engine.destroy()
      engineRef.current = null
    }
  }, [])

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    engineRef.current?.handleClick(e.clientX, e.clientY)
  }, [])

  return (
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
  )
}
