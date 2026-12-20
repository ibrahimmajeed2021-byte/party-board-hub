import { useState } from 'react'
import {
  BOARD_THEME_LIST,
  loadSavedTheme,
  saveTheme,
} from '../config/themes'
import { CPU_DIFFICULTIES } from '../engine/cpuAI'
import { DiceIcon, LadderIcon, SnakeIcon, StarIcon, TargetIcon } from './Icons'

const PARTY_BOARDS = [
  { id: 'skylineSpire', name: 'Skyline Spire', playable: true },
  { id: 'tidepoolAtoll', name: 'Tidepool Atoll', playable: true },
  { id: 'gildedExpress', name: 'Gilded Express', playable: true },
]

const PARTY_TURN_OPTIONS = [10, 12, 15, 20, 25, 30, 50, 100]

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
  initialPlayers,
  initialTheme,
  initialPartyOptions,
  onStartGame,
}) {
  const [selectedMode, setSelectedMode] = useState('party')
  const [selectedTheme, setSelectedTheme] = useState(
    () => initialTheme || loadSavedTheme(),
  )
  const [partyBoard, setPartyBoard] = useState(
    initialPartyOptions?.board || 'skylineSpire',
  )
  const [partyRuleset, setPartyRuleset] = useState(
    initialPartyOptions?.ruleset || 'party',
  )
  const [partyTurns, setPartyTurns] = useState(
    initialPartyOptions?.maxTurns || 15,
  )
  const [partyPack, setPartyPack] = useState(
    initialPartyOptions?.minigamePack || 'all',
  )
  const [partyBonusStars, setPartyBonusStars] = useState(
    initialPartyOptions?.bonusStars !== false,
  )
  const [playerCount, setPlayerCount] = useState(
    initialPlayers?.length >= 2 && initialPlayers?.length <= 4
      ? initialPlayers.length
      : 2,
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
        const conflictIdx = next.findIndex(
          (p, i) => i !== index && p.color === patch.color,
        )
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
      name:
        p.name.trim() ||
        (p.type === 'cpu' ? `CPU ${idx + 1}` : `Player ${idx + 1}`),
    }))
    onStartGame(selectedMode, sanitized, selectedTheme, {
      board: partyBoard,
      ruleset: partyRuleset,
      maxTurns: partyTurns,
      minigamePack: partyPack,
      bonusStars: partyRuleset === 'pro' ? true : partyBonusStars,
    })
  }

  return (
    <div className="menu-page">
      <header className="menu-hero">
        <div className="hero-pill">
          <DiceIcon size={14} />
          <span>Party Board Hub</span>
        </div>
        <h1 className="hero-title">Tabletop Party, Anywhere.</h1>
        <p className="hero-subtitle">
          Select a board, configure 2–4 humans or CPUs, and battle through items and round minigames.
        </p>
      </header>

      <main className="menu-grid">
        <section className="panel" aria-labelledby="mode-heading">
          <div className="panel-header">
            <h2 id="mode-heading">Game Mode</h2>
          </div>

          <div className="mode-cards mode-cards--three">
            <button
              type="button"
              className={`mode-card mode-card--party ${selectedMode === 'party' ? 'mode-card--selected' : ''}`}
              onClick={() => setSelectedMode('party')}
            >
              <div className="mode-card-top">
                <span className="mode-icon-pair">
                  <StarIcon size={18} />
                </span>
                <span className="status-badge status-badge--live">Playable</span>
              </div>
              <div className="mode-card-body">
                <h3 className="mode-title">Party Mode</h3>
                <p className="mode-desc">
                  Classic Star-hunting on multi-tier 3D boards with junctions,
                  team minigame roulette, and Bonus Stars.
                </p>
              </div>
            </button>

            <button
              type="button"
              className={`mode-card mode-card--snakes ${selectedMode === 'snakes' ? 'mode-card--selected' : ''}`}
              onClick={() => setSelectedMode('snakes')}
            >
              <div className="mode-card-top">
                <span className="mode-icon-pair">
                  <SnakeIcon size={18} />
                  <LadderIcon size={18} />
                </span>
                <span className="status-badge status-badge--live">Playable</span>
              </div>
              <div className="mode-card-body">
                <h3 className="mode-title">Snakes &amp; Ladders</h3>
                <p className="mode-desc">
                  64-tile board with Item Shops, tactical items, special spaces,
                  and end-of-round minigames.
                </p>
              </div>
            </button>

            <button
              type="button"
              className={`mode-card mode-card--ludo ${selectedMode === 'ludo' ? 'mode-card--selected' : ''}`}
              onClick={() => setSelectedMode('ludo')}
            >
              <div className="mode-card-top">
                <span className="mode-icon-pair">
                  <TargetIcon size={18} />
                </span>
                <span className="status-badge status-badge--live">
                  Playable
                </span>
              </div>
              <div className="mode-card-body">
                <h3 className="mode-title">Ludo Party</h3>
                <p className="mode-desc">
                  3D 4-token race with Lucky Sixes, Jinx Tokens, safe stars,
                  captures, shops, and round minigames.
                </p>
              </div>
            </button>
          </div>

          {selectedMode === 'party' && (
            <div className="party-setup-box">
              <div className="party-setup-group">
                <div className="theme-picker-label">Ruleset</div>
                <div className="party-pill-row" role="group" aria-label="Party ruleset">
                  <button
                    type="button"
                    className={`party-opt-pill ${partyRuleset === 'party' ? 'is-selected' : ''}`}
                    onClick={() => handleSelectRuleset('party')}
                  >
                    Party Rules
                  </button>
                  <button
                    type="button"
                    className={`party-opt-pill party-opt-pill--pro ${partyRuleset === 'pro' ? 'is-selected' : ''}`}
                    onClick={() => handleSelectRuleset('pro')}
                  >
                    Pro Rules
                  </button>
                </div>
                {partyRuleset === 'pro' && (
                  <p className="pro-rules-note">
                    Skill-first rules: starting item pick, fixed space outcomes, 3-game voting &amp; Star Duels.
                  </p>
                )}
              </div>

              <div className="party-setup-group">
                <div className="theme-picker-label">Board</div>
                <div className="party-pill-row" role="group" aria-label="Party board">
                  {PARTY_BOARDS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={!b.playable}
                      className={`party-opt-pill ${partyBoard === b.id ? 'is-selected' : ''} ${!b.playable ? 'is-locked' : ''}`}
                      onClick={() => b.playable && setPartyBoard(b.id)}
                    >
                      <span>{b.name}</span>
                      {b.badge && <em className="party-lock-tag">{b.badge}</em>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="party-setup-group">
                <div className="theme-picker-label">Turns</div>
                <div className="party-pill-row" role="group" aria-label="Turn count">
                  {PARTY_TURN_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`party-opt-pill party-opt-pill--sm tabular ${partyTurns === t ? 'is-selected' : ''}`}
                      onClick={() => setPartyTurns(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="party-setup-inline">
                <div className="party-setup-group">
                  <div className="theme-picker-label">Minigame Pack</div>
                  <div className="party-pill-row" role="group" aria-label="Minigame pack">
                    {PARTY_PACK_OPTIONS.map((pk) => (
                      <button
                        key={pk.id}
                        type="button"
                        className={`party-opt-pill party-opt-pill--sm ${partyPack === pk.id ? 'is-selected' : ''}`}
                        onClick={() => setPartyPack(pk.id)}
                      >
                        {pk.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="party-setup-group">
                  <div className="theme-picker-label">Bonus Stars</div>
                  {partyRuleset === 'pro' ? (
                    <div className="party-pill-row">
                      <span className="party-opt-pill party-opt-pill--sm is-selected">
                        1 Revealed
                      </span>
                    </div>
                  ) : (
                    <div className="party-pill-row" role="group" aria-label="Bonus stars">
                      <button
                        type="button"
                        className={`party-opt-pill party-opt-pill--sm ${partyBonusStars ? 'is-selected' : ''}`}
                        onClick={() => setPartyBonusStars(true)}
                      >
                        On
                      </button>
                      <button
                        type="button"
                        className={`party-opt-pill party-opt-pill--sm ${!partyBonusStars ? 'is-selected' : ''}`}
                        onClick={() => setPartyBonusStars(false)}
                      >
                        Off
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="theme-picker-block">
            <div className="theme-picker-label">3D Board Environment</div>
            <div className="theme-pills" role="group" aria-label="Board theme">
              {BOARD_THEME_LIST.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className={`theme-pill ${selectedTheme === theme.id ? 'is-selected' : ''}`}
                  onClick={() => handleSelectTheme(theme.id)}
                >
                  <span
                    className="theme-swatch"
                    style={{
                      background: `linear-gradient(135deg, ${theme.swatch[0]} 50%, ${theme.swatch[1]} 50%)`,
                    }}
                  />
                  <span className="theme-pill-text">
                    <strong>{theme.name}</strong>
                    <span>{theme.tagline}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="panel" aria-labelledby="players-heading">
          <div className="panel-header panel-header--row">
            <h2 id="players-heading">Players</h2>
            <div className="segmented" role="group" aria-label="Player count">
              {[2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`segmented-btn ${playerCount === count ? 'is-active' : ''}`}
                  onClick={() => setPlayerCount(count)}
                >
                  {count}P
                </button>
              ))}
            </div>
          </div>

          <div className="player-setup-list">
            {activePlayers.map((player, index) => (
              <div key={player.id} className="player-setup-row">
                <div className="player-setup-main">
                  <span
                    className="player-token-preview"
                    style={{ backgroundColor: player.color }}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>

                  <input
                    type="text"
                    className="player-name-input"
                    value={player.name}
                    maxLength={16}
                    aria-label={`Player ${index + 1} name`}
                    onChange={(e) =>
                      updatePlayer(index, { name: e.target.value })
                    }
                  />

                  <div className="segmented segmented--sm">
                    <button
                      type="button"
                      className={`segmented-btn ${player.type === 'human' ? 'is-active' : ''}`}
                      onClick={() => handleTypeChange(index, 'human')}
                    >
                      Human
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn ${player.type === 'cpu' ? 'is-active' : ''}`}
                      onClick={() => handleTypeChange(index, 'cpu')}
                    >
                      CPU
                    </button>
                  </div>
                </div>

                <div className="player-setup-sub">
                  <div className="color-swatches" role="group" aria-label="Token colour">
                    {PLAYER_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        title={c.name}
                        aria-label={`${c.name} token`}
                        className={`color-swatch ${player.color === c.hex ? 'is-selected' : ''}`}
                        style={{ backgroundColor: c.hex }}
                        onClick={() => updatePlayer(index, { color: c.hex })}
                      />
                    ))}
                  </div>

                  {player.type === 'cpu' && (
                    <div
                      className="segmented segmented--xs"
                      role="group"
                      aria-label="CPU difficulty"
                    >
                      {Object.values(CPU_DIFFICULTIES).map((diff) => (
                        <button
                          key={diff.id}
                          type="button"
                          className={`segmented-btn ${player.difficulty === diff.id ? 'is-active' : ''}`}
                          onClick={() =>
                            updatePlayer(index, { difficulty: diff.id })
                          }
                        >
                          {diff.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="menu-footer">
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={handleStart}
        >
          <DiceIcon size={18} />
          <span>
            {selectedMode === 'party'
              ? `Start ${partyRuleset === 'pro' ? 'Pro' : 'Party'} Mode (${partyTurns} Turns)`
              : selectedMode === 'ludo'
                ? 'Start Ludo Party'
                : 'Start Snakes & Ladders'}
          </span>
        </button>
      </footer>
    </div>
  )
}
