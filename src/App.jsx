import { useState } from 'react'
import MainMenu from './components/MainMenu'
import RotateLandscapePrompt from './components/RotateLandscapePrompt'
import { loadSavedTheme } from './config/themes'
import LudoGame from './modes/ludo/LudoGame'
import PartyGame from './modes/party/PartyGame'
import SnakesGame from './modes/snakes/SnakesGame'

const DEFAULT_PARTY_OPTIONS = {
  board: 'skylineSpire',
  ruleset: 'party',
  maxTurns: 15,
  minigamePack: 'all',
  bonusStars: true,
}

export default function App() {
  const [screen, setScreen] = useState('menu') // 'menu' | 'snakes' | 'ludo' | 'party'
  const [playerConfigs, setPlayerConfigs] = useState(null)
  const [boardTheme, setBoardTheme] = useState(() => loadSavedTheme())
  const [partyOptions, setPartyOptions] = useState(DEFAULT_PARTY_OPTIONS)

  function handleStartGame(mode, players, themeId, nextPartyOptions) {
    setPlayerConfigs(players)
    if (themeId) setBoardTheme(themeId)
    if (nextPartyOptions) setPartyOptions(nextPartyOptions)
    if (mode === 'party') {
      setScreen('party')
    } else if (mode === 'ludo') {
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
          initialTheme={boardTheme}
          initialPartyOptions={partyOptions}
          onStartGame={handleStartGame}
        />
      )}
      {screen === 'snakes' && (
        <SnakesGame
          playerConfigs={playerConfigs}
          theme={boardTheme}
          onBackToMenu={() => setScreen('menu')}
        />
      )}
      {screen === 'ludo' && (
        <LudoGame
          playerConfigs={playerConfigs}
          theme={boardTheme}
          onBackToMenu={() => setScreen('menu')}
        />
      )}
      {screen === 'party' && (
        <PartyGame
          playerConfigs={playerConfigs}
          theme={boardTheme}
          partyOptions={partyOptions}
          onBackToMenu={() => setScreen('menu')}
        />
      )}
      {screen !== 'menu' && <RotateLandscapePrompt />}
    </div>
  )
}
