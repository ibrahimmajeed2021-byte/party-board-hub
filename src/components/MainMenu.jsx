import { artUrl } from '../art'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import FullscreenButton from './FullscreenButton'
import './PartyMenu.css'
import { BOARD_THEME_LIST, loadSavedTheme, saveTheme } from '../config/themes'
import { CPU_DIFFICULTIES } from '../engine/cpuAI'
import {
  BoostIcon,
  CoinIcon,
  DiceIcon,
  LadderIcon,
  StarIcon,
  SwapIcon,
  TargetIcon,
} from './Icons'

const Arcade = lazy(() => import('./Arcade'))
const artwork = (name) => artUrl('worlds/' + name)

const PARTY_BOARDS = [
  {
    id: 'skylineSpire',
    name: 'Skyline Spire',
    detail: 'Express lifts & power surges',
    icon: BoostIcon,
    tint: '#81c8ff',
  },
  {
    id: 'tidepoolAtoll',
    name: 'Tidepool Atoll',
    detail: 'Changing tides & shortcuts',
    icon: SwapIcon,
    tint: '#72e7c6',
  },
  {
    id: 'gildedExpress',
    name: 'Gilded Express',
    detail: 'Ride the rails to the engine',
    icon: CoinIcon,
    tint: '#ffd17c',
  },
]

const PARTY_TURN_OPTIONS = [5, 10, 12, 15, 20, 25, 30, 50, 100]

const PARTY_PACK_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'family', label: 'Family' },
  { id: 'action', label: 'Action' },
  { id: 'pro', label: 'Pro' },
]

const PLAYER_COLORS = [
  { id: 'coral', name: 'Coral', hex: '#F26457' },
  { id: 'sky', name: 'Sky', hex: '#4BA3E3' },
  { id: 'mint', name: 'Mint', hex: '#3ECF8E' },
  { id: 'amber', name: 'Amber', hex: '#F5B82E' },
  { id: 'lavender', name: 'Lavender', hex: '#A78BFA' },
  { id: 'rose', name: 'Rose', hex: '#F472B6' },
]

const DEFAULT_PLAYERS = [
  { id: 'p1', name: 'Player 1', color: '#F26457', type: 'human', difficulty: 'normal' },
  { id: 'p2', name: 'CPU 2', color: '#4BA3E3', type: 'cpu', difficulty: 'normal' },
  { id: 'p3', name: 'CPU 3', color: '#3ECF8E', type: 'cpu', difficulty: 'easy' },
  { id: 'p4', name: 'CPU 4', color: '#F5B82E', type: 'cpu', difficulty: 'hard' },
]

export default function MainMenu({
  initialMode = 'party',
  initialPlayers,
  initialTheme,
  initialPartyOptions,
  onStartGame,
}) {
  const [selectedMode, setSelectedMode] = useState(initialMode)
  const [step, setStep] = useState(initialPlayers ? 'setup' : 'choose')
  const [panel, setPanel] = useState(initialMode === 'party' ? 'Boards' : 'Rules')
  const pageRef = useRef(null)
  const headingRef = useRef(null)
  const changedStepRef = useRef(false)

  useEffect(() => {
    if (changedStepRef.current) {
      pageRef.current?.scrollTo({ top: 0 })
      headingRef.current?.focus({ preventScroll: true })
    }
  }, [step, panel])
  const [selectedTheme, setSelectedTheme] = useState(() => initialTheme || loadSavedTheme())
  const [partyBoard, setPartyBoard] = useState(initialPartyOptions?.board || 'skylineSpire')
  const [partyRuleset, setPartyRuleset] = useState(initialPartyOptions?.ruleset || 'party')
  const [partyTurns, setPartyTurns] = useState(initialPartyOptions?.maxTurns || 15)
  const [partyPack, setPartyPack] = useState(initialPartyOptions?.minigamePack || 'all')
  const [partyBonusStars, setPartyBonusStars] = useState(
    initialPartyOptions?.bonusStars !== false,
  )
  const [playerCount, setPlayerCount] = useState(
    initialPlayers?.length >= 2 && initialPlayers?.length <= 4 ? initialPlayers.length : 2,
  )
  const [players, setPlayers] = useState(() => {
    if (initialPlayers && initialPlayers.length >= 2) {
      return DEFAULT_PLAYERS.map((def, idx) => initialPlayers[idx] || def)
    }
    return DEFAULT_PLAYERS
  })

  const activePlayers = players.slice(0, playerCount)

  function updatePlayer(index, patch) {
    setPlayers((prev) => {
      const next = [...prev]
      if (patch.color) {
        const conflictIdx = next.findIndex((p, i) => i !== index && p.color === patch.color)
        if (conflictIdx !== -1) {
          next[conflictIdx] = {
            ...next[conflictIdx],
            color: next[index].color,
          }
        }
      }
      next[index] = { ...next[index], ...patch }
      return next
    })
  }

  function handleTypeChange(index, newType) {
    const current = players[index]
    const defaultHumanName = `Player ${index + 1}`
    const defaultCpuName = `CPU ${index + 1}`
    const shouldRename =
      current.name === defaultHumanName ||
      current.name === defaultCpuName ||
      current.name.trim() === ''

    updatePlayer(index, {
      type: newType,
      name: shouldRename
        ? newType === 'cpu'
          ? defaultCpuName
          : defaultHumanName
        : current.name,
    })
  }

  function handleSelectTheme(themeId) {
    setSelectedTheme(themeId)
    saveTheme(themeId)
  }

  function handleSelectRuleset(nextRule) {
    setPartyRuleset(nextRule)
    if (nextRule === 'pro') {
      setPartyTurns(12)
      setPartyBonusStars(true)
    } else if (partyTurns === 12) {
      setPartyTurns(15)
    }
  }

  function handleStart() {
    const sanitized = activePlayers.map((p, idx) => ({
      ...p,
      name: p.name.trim() || (p.type === 'cpu' ? `CPU ${idx + 1}` : `Player ${idx + 1}`),
    }))
    onStartGame(selectedMode, sanitized, selectedTheme, {
      board: partyBoard,
      ruleset: partyRuleset,
      maxTurns: partyTurns,
      minigamePack: partyPack,
      bonusStars: partyRuleset === 'pro' ? true : partyBonusStars,
    })
  }

  const mode = GAME_MODES.find((m) => m.id === selectedMode) || GAME_MODES[0]
  const selectedBoard = PARTY_BOARDS.find((b) => b.id === partyBoard) || PARTY_BOARDS[0]

  function goToStep(next) {
    changedStepRef.current = true
    setStep(next)
  }

  const home = step === 'choose'
  const party = selectedMode === 'party'
  const tabs = party ? ['Boards', 'Players', 'Rules'] : ['Players', 'Rules']
  const covers = home ? GAME_MODES : PARTY_BOARDS
  const background =
    home || step === 'arcade'
      ? 'sea'
      : party
        ? { skylineSpire: 'sky', tidepoolAtoll: 'sea', gildedExpress: 'alpine' }[partyBoard]
        : selectedMode === 'ludo'
          ? 'candy'
          : 'sea'
  return (
    <div className="pbh-menu" style={{ '--land': 'url(' + artwork(background) + ')' }}>
      <div className="pbh-menu-inner">
        <header className="pbh-topbar">
          {home ? (
            <span className="local-play">
              <DiceIcon size={24} /> 2–4 players
            </span>
          ) : (
            <button className="pbh-back" onClick={() => goToStep('choose')}>
              ← Games
            </button>
          )}
          <h1 tabIndex={-1} ref={headingRef}>
            {home ? (
              <>
                Party <b>Board</b> Hub
              </>
            ) : step === 'arcade' ? (
              'Minigame Arcade'
            ) : (
              mode.name
            )}
          </h1>
          <FullscreenButton className="pbh-fullscreen" lockOrientation={false} />
        </header>
        {step === 'setup' && (
          <nav className="setup-tabs" aria-label="Match settings">
            {tabs.map((tab) => (
              <button key={tab} aria-pressed={panel === tab} onClick={() => setPanel(tab)}>
                {tab}
              </button>
            ))}
          </nav>
        )}
        <main ref={pageRef} className={'lobby-content ' + step}>
          {step === 'arcade' ? (
            <Suspense fallback="Opening arcade…">
              <Arcade players={players} />
            </Suspense>
          ) : home || panel === 'Boards' ? (
            <div
              className="cover-row"
              role="group"
              aria-label={home ? 'Game mode' : 'Party board'}
            >
              {covers.map(({ id, name, detail, icon: Icon }, i) => (
                <button
                  key={id}
                  className={'world-cover cover-' + i}
                  aria-pressed={home ? undefined : id === partyBoard}
                  onClick={() => {
                    if (!home) return setPartyBoard(id)
                    setSelectedMode(id)
                    setPanel(id === 'party' ? 'Boards' : 'Players')
                    goToStep('setup')
                  }}
                >
                  <img src={artwork(id)} alt="" fetchPriority="high" />
                  <span className="cover-label">
                    <strong>{name}</strong>
                    <small>{detail}</small>
                  </span>
                  <span className="cover-icon" aria-hidden="true">
                    {!home && partyBoard === id ? '✓' : <Icon size={24} />}
                  </span>
                </button>
              ))}
            </div>
          ) : panel === 'Rules' ? (
            <section className="pbh-panel rule-grid">
              {!party && (
                <p>
                  {selectedMode === 'ludo'
                    ? 'Roll a six to enter. Capture rivals and bring all four tokens home.'
                    : 'Land on 64 to win. If you roll past it, bounce back.'}
                </p>
              )}
              {party && (
                <>
                  <div className="pbh-setting">
                    <span className="pbh-label">Ruleset</span>
                    <ChoiceGroup
                      label="Party ruleset"
                      selected={partyRuleset}
                      onSelect={handleSelectRuleset}
                      options={[
                        { id: 'party', label: 'Party Rules' },
                        { id: 'pro', label: 'Pro Rules' },
                      ]}
                    />
                    {partyRuleset === 'pro' && (
                      <p className="pbh-note">
                        Starting item pick, fixed space outcomes, minigame voting and Star
                        Duels.
                      </p>
                    )}
                  </div>
                  <div className="pbh-setting">
                    <span className="pbh-label">Turns</span>
                    <ChoiceGroup
                      label="Turn count"
                      selected={partyTurns}
                      onSelect={setPartyTurns}
                      options={PARTY_TURN_OPTIONS.map((t) => ({ id: t, label: t }))}
                    />
                  </div>
                  <div className="pbh-setting">
                    <span className="pbh-label">Minigame pack</span>
                    <ChoiceGroup
                      label="Minigame pack"
                      selected={partyPack}
                      onSelect={setPartyPack}
                      options={PARTY_PACK_OPTIONS}
                    />
                  </div>
                  <div className="pbh-setting">
                    <span className="pbh-label">Bonus stars</span>
                    {partyRuleset === 'pro' ? (
                      <p className="pbh-note">1 revealed bonus star (Pro Rules)</p>
                    ) : (
                      <ChoiceGroup
                        label="Bonus stars"
                        selected={partyBonusStars}
                        onSelect={setPartyBonusStars}
                        options={[
                          { id: true, label: 'On' },
                          { id: false, label: 'Off' },
                        ]}
                      />
                    )}
                  </div>
                </>
              )}
              <div className="pbh-setting">
                <span className="pbh-label">{party ? 'Lighting' : 'Board environment'}</span>
                <div className="pbh-themes" role="group" aria-label="Board theme">
                  {BOARD_THEME_LIST.map((theme) => (
                    <button
                      className={'pbh-theme' + (selectedTheme === theme.id ? ' is-chosen' : '')}
                      aria-pressed={selectedTheme === theme.id}
                      key={theme.id}
                      type="button"
                      onClick={() => handleSelectTheme(theme.id)}
                    >
                      <span
                        className="pbh-theme-swatch"
                        style={{
                          background: `linear-gradient(140deg, ${theme.swatch[0]}, ${theme.swatch[1]})`,
                        }}
                      />
                      <span>
                        <strong>{theme.name}</strong>
                        <small>{theme.tagline}</small>
                      </span>
                      <span className="pbh-board-check" aria-hidden="true">
                        {selectedTheme === theme.id ? '✓' : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : (
            <section className="pbh-panel pbh-player-panel" aria-labelledby="pbh-players-title">
              <div className="pbh-panel-heading">
                <h2 id="pbh-players-title">Players</h2>
                <ChoiceGroup
                  label="Player count"
                  selected={playerCount}
                  onSelect={setPlayerCount}
                  options={[2, 3, 4].map((n) => ({ id: n, label: `${n}P` }))}
                />
              </div>
              <div className="pbh-player-list">
                {activePlayers.map((player, index) => (
                  <div
                    key={player.id}
                    className="pbh-player"
                    style={{ '--player-color': player.color }}
                  >
                    <div className="pbh-player-main">
                      <span className="pbh-avatar" aria-hidden="true">
                        <span>{index + 1}</span>
                      </span>
                      <input
                        type="text"
                        value={player.name}
                        maxLength={16}
                        aria-label={`Player ${index + 1} name`}
                        onChange={(e) => updatePlayer(index, { name: e.target.value })}
                      />
                    </div>
                    <ChoiceGroup
                      label={`Player ${index + 1} type`}
                      selected={player.type}
                      onSelect={(type) => handleTypeChange(index, type)}
                      options={[
                        { id: 'human', label: 'Human' },
                        { id: 'cpu', label: 'CPU' },
                      ]}
                    />
                    <div
                      className="pbh-colors"
                      role="group"
                      aria-label={`Player ${index + 1} token colour`}
                    >
                      {PLAYER_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          aria-label={`${c.name} token`}
                          title={c.name}
                          aria-pressed={player.color === c.hex}
                          onClick={() => updatePlayer(index, { color: c.hex })}
                          className="pbh-color"
                        >
                          <span style={{ background: c.hex }}>
                            {player.color === c.hex ? '✓' : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                    {player.type === 'cpu' && (
                      <ChoiceGroup
                        label={`Player ${index + 1} CPU difficulty`}
                        selected={player.difficulty}
                        onSelect={(difficulty) => updatePlayer(index, { difficulty })}
                        options={Object.values(CPU_DIFFICULTIES).map((d) => ({
                          id: d.id,
                          label: d.label,
                        }))}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
        {home && (
          <footer className="arcade-link">
            <button className="pbh-cta" onClick={() => goToStep('arcade')}>
              <TargetIcon size={25} /> Minigame Arcade <span>›</span>
            </button>
          </footer>
        )}
        {step === 'setup' && (
          <footer className="pbh-start-bar">
            <div>
              <strong>{selectedMode === 'party' ? selectedBoard.name : mode.name}</strong>
              <span>
                {playerCount} players
                {selectedMode === 'party'
                  ? ` · ${partyTurns} turns · ${partyRuleset === 'pro' ? 'Pro' : 'Party'} rules`
                  : ''}
              </span>
            </div>
            <button type="button" className="pbh-cta" onClick={handleStart}>
              <DiceIcon size={22} /> Start match{' '}
              <span className="pbh-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </footer>
        )}
      </div>
    </div>
  )
}

const GAME_MODES = [
  {
    id: 'party',
    name: 'Party Mode',
    detail: 'Chase stars and win minigames',
    icon: StarIcon,
    tint: '#ffcb73',
  },
  {
    id: 'snakes',
    name: 'Snakes & Ladders',
    detail: 'Land exactly on square 64',
    icon: LadderIcon,
    tint: '#74e4b8',
  },
  {
    id: 'ludo',
    name: 'Ludo Party',
    detail: 'Bring your whole team home',
    icon: TargetIcon,
    tint: '#b5a4ff',
  },
]

function ChoiceGroup({ label, selected, onSelect, options }) {
  return (
    <div className="pbh-options" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.id)}
          type="button"
          aria-pressed={selected === option.id}
          onClick={() => onSelect(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
