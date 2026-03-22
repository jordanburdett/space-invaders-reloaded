import { useState, useCallback } from 'react'
import { GameCanvas } from './components/GameCanvas.tsx'
import { DailyResultCard } from './components/DailyResultCard.tsx'
import { getDailyResult, type DailyResult } from './game/daily.ts'
import './App.css'

function App() {
  // Show a result card when the user views Daily results (on revisit or after game)
  const [pendingResult, setPendingResult] = useState<DailyResult | null>(null)

  // Called by GameCanvas when a daily game finishes (game-over screen reached)
  const handleDailyComplete = useCallback((result: DailyResult) => {
    setPendingResult(result)
  }, [])

  // Called when user tries to start Daily mode but has already played today
  const handleShowDailyResult = useCallback(() => {
    const existing = getDailyResult()
    if (existing) setPendingResult(existing)
  }, [])

  const handleCloseResult = useCallback(() => {
    setPendingResult(null)
  }, [])

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: '#1C1C1C',
      }}
    >
      <GameCanvas
        onDailyComplete={handleDailyComplete}
        onShowDailyResult={handleShowDailyResult}
      />
      {pendingResult && (
        <DailyResultCard result={pendingResult} onClose={handleCloseResult} />
      )}
    </div>
  )
}

export default App
