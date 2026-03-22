import { useCallback } from 'react'

function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0
}

interface FireButtonProps {
  onFire: () => void
}

export function FireButton({ onFire }: FireButtonProps) {
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault()
      onFire()
    },
    [onFire]
  )

  if (!isTouchDevice()) return null

  return (
    <button
      onPointerDown={handlePointerDown}
      aria-label="Fire"
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        width: 72,
        height: 72,
        minWidth: 72,
        minHeight: 72,
        background: 'rgba(232, 160, 32, 0.85)',
        color: '#1C1C1C',
        border: '3px solid #E8A020',
        borderRadius: '50%',
        fontFamily: '"Press Start 2P", monospace',
        fontSize: 11,
        fontWeight: 'bold',
        cursor: 'pointer',
        userSelect: 'none',
        touchAction: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
      }}
    >
      FIRE
    </button>
  )
}
