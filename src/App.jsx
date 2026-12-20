import { lazy, Suspense, useState } from 'react'
import MainMenu from './components/MainMenu'
import GameBoundary from './components/GameBoundary'
import './components/MobileBoard.css'
import RotateLandscapePrompt from './components/RotateLandscapePrompt'
import { loadSavedTheme } from './config/themes'

const LudoGame = lazy(() => import('./modes/ludo/LudoGame'))
const PartyGame = lazy(() => import('./modes/party/PartyGame'))
const SnakesGame = lazy(() => import('./modes/snakes/SnakesGame'))

const DEFAULT_PARTY_OPTIONS = {
  board: 'skylineSpire',
  ruleset: 'party',
  maxTurns: 15,
  minigamePack: 'all',
  bonusStars: true,
}

export default function App() {
  const [screen, setScreen] = useState('menu')
  const [lastMode, setLastMode] = useState('party')
  const [playerConfigs, setPlayerConfigs] = useState(null)
  const [boardTheme, setBoardTheme] = useState(() => loadSavedTheme())
  const [partyOptions, setPartyOptions] = useState(DEFAULT_PARTY_OPTIONS)

  function handleStartGame(mode, players, themeId, nextPartyOptions) {
    const nextMode = mode === 'party' || mode === 'ludo' ? mode : 'snakes'
    setPlayerConfigs(players)
    if (themeId) setBoardTheme(themeId)
    if (nextPartyOptions) setPartyOptions(nextPartyOptions)
    setLastMode(nextMode)
    setScreen(nextMode)
  }

  const backToMenu = () => setScreen('menu')
  const Game = screen === 'party' ? PartyGame : screen === 'ludo' ? LudoGame : SnakesGame

  return (
    <div className={`app-shell${screen === 'menu' ? ' app-shell--menu' : ''}`}>
      {screen === 'menu' ? (
        <MainMenu
          initialMode={lastMode}
          initialPlayers={playerConfigs}
          initialTheme={boardTheme}
          initialPartyOptions={partyOptions}
          onStartGame={handleStartGame}
        />
      ) : (
        <GameBoundary key={screen} onBack={backToMenu}>
          <Suspense fallback={<div className="pbh-system-screen" role="status"><h1>Loading your board…</h1><button className="pbh-back" onClick={backToMenu}>Back to menu</button></div>}>
            <Game
              playerConfigs={playerConfigs}
              theme={boardTheme}
              {...(screen === 'party' ? { partyOptions } : {})}
              onBackToMenu={backToMenu}
            />
            <RotateLandscapePrompt />
          </Suspense>
        </GameBoundary>
      )}
    </div>
  )
}
