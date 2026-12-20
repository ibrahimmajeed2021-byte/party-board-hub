import { useState } from 'react'
import MainMenu from './components/MainMenu'
import LudoGame from './modes/ludo/LudoGame'
import SnakesGame from './modes/snakes/SnakesGame'

export default function App() {
  const [screen, setScreen] = useState('menu') // 'menu' | 'snakes' | 'ludo'
  const [playerConfigs, setPlayerConfigs] = useState(null)

  function handleStartGame(mode, players) {
    setPlayerConfigs(players)
    if (mode === 'ludo') {
      setScreen('ludo')
    } else {
      setScreen('snakes')
    }
  }

  return (
    <div className="app-shell">
      {screen === 'menu' && (
        <MainMenu
          initialPlayers={playerConfigs}
          onStartGame={handleStartGame}
        />
      )}
      {screen === 'snakes' && (
        <SnakesGame
          playerConfigs={playerConfigs}
          onBackToMenu={() => setScreen('menu')}
        />
      )}
      {screen === 'ludo' && (
        <LudoGame
          playerConfigs={playerConfigs}
          onBackToMenu={() => setScreen('menu')}
        />
      )}
    </div>
  )
}
