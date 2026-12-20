import { useEffect, useRef, useState } from 'react'
import FullscreenButton from './FullscreenButton'
import './PartyMenu.css'
import {
  BOARD_THEME_LIST,
  loadSavedTheme,
  saveTheme,
} from '../config/themes'
import { CPU_DIFFICULTIES } from '../engine/cpuAI'
import { BoostIcon, CoinIcon, DiceIcon, LadderIcon, StarIcon, SwapIcon, TargetIcon } from './Icons'

const PARTY_BOARDS = [
  { id: 'skylineSpire', name: 'Skyline Spire', detail: 'Express lifts & power surges', icon: BoostIcon, tint: '#81c8ff' },
  { id: 'tidepoolAtoll', name: 'Tidepool Atoll', detail: 'Changing tides & shortcuts', icon: SwapIcon, tint: '#72e7c6' },
  { id: 'gildedExpress', name: 'Gilded Express', detail: 'A moving three-car sky train', icon: CoinIcon, tint: '#ffd17c' },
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
  initialMode = 'party',
  initialPlayers,
  initialTheme,
  initialPartyOptions,
  onStartGame,
}) {
  const [selectedMode, setSelectedMode] = useState(initialMode)
  const [step, setStep] = useState(initialPlayers ? 'setup' : 'choose')
  const pageRef = useRef(null)
  const headingRef = useRef(null)
  const changedStepRef = useRef(false)

  useEffect(() => {
    if (changedStepRef.current) {
      pageRef.current?.scrollTo({ top: 0 })
      headingRef.current?.focus({ preventScroll: true })
    }
  }, [step])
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

  const mode = GAME_MODES.find((m) => m.id === selectedMode) || GAME_MODES[0]
  const selectedBoard = PARTY_BOARDS.find((b) => b.id === partyBoard) || PARTY_BOARDS[0]

  function goToStep(next) {
    changedStepRef.current = true
    setStep(next)
  }

  return (
    <div className="pbh-menu" ref={pageRef}>
      <div className="pbh-menu-inner">
        <header className="pbh-topbar">
          <div className="pbh-brand">
            <span className="pbh-brand-mark"><DiceIcon size={26} /></span>
            <span>Party <strong>Board Hub</strong></span>
          </div>
          <FullscreenButton className="pbh-fullscreen" lockOrientation={false} />
        </header>

        {step === 'choose' ? (
          <main className="pbh-choose">
            <section className="pbh-keyart" aria-label="Party Board Hub illustrated world">
              <img className="pbh-keyart-image" src={import.meta.env.BASE_URL + 'party-world.webp'} alt="" fetchPriority="high" />
              <div className="pbh-hero-shade" />
              <div className="pbh-hero-content">
                <div className="pbh-hero-heading">
                  <h1 ref={headingRef} tabIndex={-1}>Your next<br /><span>party awaits.</span></h1>
                  <p>Roll the dice, outsmart your rivals and turn the tables.</p>
                </div>
                <button className="pbh-cta" onClick={() => goToStep('setup')}>
                  <span>Set up match</span><span className="pbh-arrow" aria-hidden="true">→</span>
                </button>
              </div>
              <div className="pbh-art-caption"><span className="pbh-live-dot" /> Local play · 2–4 players</div>
            </section>

            <section className="pbh-mode-section" aria-labelledby="pbh-mode-title">
              <h2 id="pbh-mode-title">Choose your game</h2>
              <div className="pbh-mode-grid" role="group" aria-label="Game mode">
                {GAME_MODES.map(({ id, name, detail, icon: Icon, tint }) => (
                  <button
                    key={id}
                    type="button"
                    className={'pbh-mode-card' + (selectedMode === id ? ' is-chosen' : '')}
                    style={{ '--mode-tint': tint }}
                    aria-current={selectedMode === id ? 'true' : undefined}
                    onClick={() => { setSelectedMode(id); goToStep('setup') }}
                  >
                    <span className="pbh-mode-icon"><Icon size={34} /></span>
                    <span className="pbh-mode-copy"><strong>{name}</strong><span>{detail}</span></span>
                    <span className="pbh-selection" aria-hidden="true">{selectedMode === id ? '✓' : '›'}</span>
                  </button>
                ))}
              </div>
            </section>
          </main>
        ) : (
          <main className="pbh-setup">
            <div className="pbh-setup-heading">
              <button className="pbh-back" type="button" onClick={() => goToStep('choose')}><span aria-hidden="true">←</span> Games</button>
              <div>
                <h1 tabIndex={-1} ref={headingRef}>{mode.name}</h1>
                <p>Set up your match</p>
              </div>
            </div>
            <div className="pbh-setup-grid">
              <section className="pbh-panel" aria-labelledby="pbh-match-title">
                <h2 id="pbh-match-title">Match settings</h2>
                {selectedMode === 'party' && (
                  <>
                    <div className="pbh-setting">
                      <span className="pbh-label">Board</span>
                      <div className="pbh-boards" role="group" aria-label="Party board">
                        {PARTY_BOARDS.map(({ id, name, detail, icon: Icon, tint }) => (
                          <button key={id} type="button" className={'pbh-board-option' + (partyBoard === id ? ' is-chosen' : '')}
                            style={{ '--mode-tint': tint }} aria-pressed={partyBoard === id} onClick={() => setPartyBoard(id)}>
                            <span className="pbh-board-icon"><Icon size={25} /></span>
                            <span><strong>{name}</strong><small>{detail}</small></span>
                            <span className="pbh-board-check" aria-hidden="true">{partyBoard === id ? '✓' : ''}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="pbh-setting">
                      <span className="pbh-label">Ruleset</span>
                      <ChoiceGroup label="Party ruleset" selected={partyRuleset} onSelect={handleSelectRuleset} options={[{ id: 'party', label: 'Party Rules' }, { id: 'pro', label: 'Pro Rules' }]} />
                      {partyRuleset === 'pro' && <p className="pbh-note">Starting item pick, fixed space outcomes, minigame voting and Star Duels.</p>}
                    </div>
                    <div className="pbh-setting">
                      <span className="pbh-label">Turns</span>
                      <ChoiceGroup label="Turn count" selected={partyTurns} onSelect={setPartyTurns} options={PARTY_TURN_OPTIONS.map(t => ({ id: t, label: t }))} />
                    </div>
                    <div className="pbh-setting">
                      <span className="pbh-label">Minigame pack</span>
                      <ChoiceGroup label="Minigame pack" selected={partyPack} onSelect={setPartyPack} options={PARTY_PACK_OPTIONS} />
                    </div>
                    <div className="pbh-setting">
                      <span className="pbh-label">Bonus stars</span>
                      {partyRuleset === 'pro' ? <p className="pbh-note">1 revealed bonus star (Pro Rules)</p> :
                        <ChoiceGroup label="Bonus stars" selected={partyBonusStars} onSelect={setPartyBonusStars} options={[{ id: true, label: 'On' }, { id: false, label: 'Off' }]} />}
                    </div>
                  </>
                )}
                <div className="pbh-setting">
                  <span className="pbh-label">Board environment</span>
                  <div className="pbh-themes" role="group" aria-label="Board theme">
                    {BOARD_THEME_LIST.map(theme => (
                      <button className={'pbh-theme' + (selectedTheme === theme.id ? ' is-chosen' : '')} aria-pressed={selectedTheme === theme.id}
                        key={theme.id} type="button" onClick={() => handleSelectTheme(theme.id)}>
                        <span className="pbh-theme-swatch" style={{ background: `linear-gradient(140deg, ${theme.swatch[0]}, ${theme.swatch[1]})` }} />
                        <span><strong>{theme.name}</strong><small>{theme.tagline}</small></span>
                        <span className="pbh-board-check" aria-hidden="true">{selectedTheme === theme.id ? '✓' : ''}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="pbh-panel pbh-player-panel" aria-labelledby="pbh-players-title">
                <div className="pbh-panel-heading">
                  <h2 id="pbh-players-title">Players</h2>
                  <ChoiceGroup label="Player count" selected={playerCount} onSelect={setPlayerCount} options={[2,3,4].map(n => ({id:n,label:`${n}P`}))} />
                </div>
                <div className="pbh-player-list">
                  {activePlayers.map((player, index) => (
                    <div key={player.id} className="pbh-player" style={{ '--player-color': player.color }}>
                      <div className="pbh-player-main">
                        <span className="pbh-avatar" aria-hidden="true"><span>{index + 1}</span></span>
                        <input type="text" value={player.name} maxLength={16} aria-label={`Player ${index + 1} name`} onChange={e => updatePlayer(index, { name: e.target.value })}/>
                      </div>
                      <ChoiceGroup label={`Player ${index + 1} type`} selected={player.type} onSelect={type => handleTypeChange(index,type)} options={[{id:'human',label:'Human'},{id:'cpu',label:'CPU'}]} />
                      <div className="pbh-colors" role="group" aria-label={`Player ${index + 1} token colour`}>
                        {PLAYER_COLORS.map(c => (
                          <button key={c.id} type="button" aria-label={`${c.name} token`} title={c.name} aria-pressed={player.color === c.hex}
                            onClick={() => updatePlayer(index,{color:c.hex})} className="pbh-color">
                            <span style={{background:c.hex}}>{player.color === c.hex ? '✓' : ''}</span>
                          </button>
                        ))}
                      </div>
                      {player.type === 'cpu' && (
                        <ChoiceGroup label={`Player ${index + 1} CPU difficulty`} selected={player.difficulty} onSelect={difficulty => updatePlayer(index,{difficulty})} options={Object.values(CPU_DIFFICULTIES).map(d => ({id:d.id,label:d.label}))} />
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </div>
            <footer className="pbh-start-bar">
              <div><strong>{selectedMode === 'party' ? selectedBoard.name : mode.name}</strong><span>{playerCount} players{selectedMode === 'party' ? ` · ${partyTurns} turns · ${partyRuleset === 'pro' ? 'Pro' : 'Party'} rules` : ''}</span></div>
              <button type="button" className="pbh-cta" onClick={handleStart}><DiceIcon size={22} /> Start match <span className="pbh-arrow" aria-hidden="true">→</span></button>
            </footer>
          </main>
        )}
      </div>
    </div>
  )
}

const GAME_MODES = [
  { id: 'party', name: 'Party Mode', detail: 'Collect stars. Outsmart your rivals.', icon: StarIcon, tint: '#ffcb73' },
  { id: 'snakes', name: 'Snakes & Ladders', detail: 'Climb fast, dodge the slides.', icon: LadderIcon, tint: '#74e4b8' },
  { id: 'ludo', name: 'Ludo Party', detail: 'Race your team of four tokens home.', icon: TargetIcon, tint: '#b5a4ff' },
]

function ChoiceGroup({ label, selected, onSelect, options }) {
  return (
    <div className="pbh-options" role="group" aria-label={label}>
      {options.map(option => (
        <button key={String(option.id)} type="button" aria-pressed={selected === option.id} onClick={() => onSelect(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
