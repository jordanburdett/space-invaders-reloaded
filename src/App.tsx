import { GameCanvas } from './components/GameCanvas.tsx'
import './App.css'

function App() {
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
      <GameCanvas />
    </div>
  )
}

export default App
