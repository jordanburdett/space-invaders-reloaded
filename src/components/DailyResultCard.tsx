import { useCallback } from 'react'
import { buildEmojiRow, buildShareText, type DailyResult } from '../game/daily.ts'

interface DailyResultCardProps {
  result: DailyResult
  onClose: () => void
}

export function DailyResultCard({ result, onClose }: DailyResultCardProps) {
  const emojiRow = buildEmojiRow(result.waveResults)
  const shareText = buildShareText(result)

  const handleShare = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareText)
    } catch {
      // Fallback: no-op if clipboard unavailable
    }
  }, [shareText])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daily challenge result"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 200,
        padding: 16,
      }}
    >
      <div
        style={{
          background: '#1C1C1C',
          border: '2px solid #E8A020',
          borderRadius: 8,
          padding: '32px 24px',
          maxWidth: 420,
          width: '100%',
          textAlign: 'center',
          fontFamily: '"Press Start 2P", monospace',
          color: '#E8A020',
        }}
      >
        <h2
          style={{
            fontSize: 14,
            marginBottom: 24,
            letterSpacing: 1,
            lineHeight: 1.6,
          }}
        >
          DAILY WAVE CHALLENGE
        </h2>

        <div
          style={{
            fontSize: 28,
            fontFamily: '"Press Start 2P", monospace',
            marginBottom: 16,
          }}
        >
          {result.wavesCleared}
          <span style={{ fontSize: 18, color: '#aaa' }}>/10</span>
        </div>

        <div style={{ color: '#aaa', fontSize: 10, marginBottom: 8, letterSpacing: 1 }}>
          WAVES CLEARED
        </div>

        <div
          style={{
            fontSize: 13,
            marginBottom: 24,
            color: '#fff',
          }}
        >
          SCORE: {result.finalScore.toLocaleString()}
        </div>

        <div
          aria-label="Wave results emoji row"
          style={{
            fontSize: 22,
            marginBottom: 24,
            letterSpacing: 2,
            lineHeight: 1.4,
          }}
        >
          {emojiRow}
        </div>

        <div
          style={{
            fontSize: 8,
            color: '#666',
            marginBottom: 28,
            letterSpacing: 1,
          }}
        >
          👾 CLEARED &nbsp; 💀 DIED &nbsp; ⬛ NOT REACHED
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <button
            onClick={handleShare}
            aria-label="Copy results to clipboard"
            style={{
              background: '#E8A020',
              color: '#1C1C1C',
              border: 'none',
              borderRadius: 4,
              padding: '10px 20px',
              fontFamily: '"Press Start 2P", monospace',
              fontSize: 10,
              cursor: 'pointer',
              letterSpacing: 1,
            }}
          >
            SHARE
          </button>

          <button
            onClick={onClose}
            aria-label="Close result card"
            style={{
              background: 'transparent',
              color: '#E8A020',
              border: '2px solid #E8A020',
              borderRadius: 4,
              padding: '10px 20px',
              fontFamily: '"Press Start 2P", monospace',
              fontSize: 10,
              cursor: 'pointer',
              letterSpacing: 1,
            }}
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  )
}
