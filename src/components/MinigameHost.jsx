import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MINIGAME_PAYOUTS } from '../config/economy'
import { coinGain, diceLand, diceTick, specialSpace } from '../engine/sound'
import { getMinigamePool, cover, stage as stageArt } from '../minigames'
import { CoinIcon, CrownIcon, TrophyIcon } from './Icons'

const WHEEL_PALETTE = [
  '#1d4ed8',
  '#15803d',
  '#7e22ce',
  '#b45309',
  '#0f766e',
  '#be123c',
  '#4338ca',
  '#334155',
]

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function buildSlicePath(cx, cy, r, startDeg, endDeg) {
  const start = polarToCartesian(cx, cy, r, endDeg)
  const end = polarToCartesian(cx, cy, r, startDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

function buildWheelSlices(games) {
  const span = 360 / Math.max(1, games.length)
  return games.map((game, idx) => ({
    game,
    startDeg: idx * span,
    endDeg: (idx + 1) * span,
    midDeg: (idx + 0.5) * span,
    fill: WHEEL_PALETTE[idx % WHEEL_PALETTE.length],
  }))
}

function getSliceIndexAtTop(slices, rotationDeg) {
  const pointerAngle = (((360 - (rotationDeg % 360)) % 360) + 360) % 360
  for (let i = 0; i < slices.length; i += 1) {
    if (pointerAngle >= slices[i].startDeg && pointerAngle < slices[i].endDeg) {
      return i
    }
  }
  return 0
}

export default function MinigameHost({
  arcade = false,
  round,
  players,
  minigame = null,
  initialVariant = null,
  mode = 'snakes',
  pack = 'all',
  matchup = null,
  lastMinigameId = null,
  potCoins = null,
  ruleset = 'party',
  allyAdvantagePlayerId = null,
  allyName = null,
  onComplete,
}) {
  const [stage, setStage] = useState(arcade ? 'intro' : 'splash') // splash | roulette | vote | intro | playing | podium
  const [wheelPhase, setWheelPhase] = useState('spinning') // spinning | decelerating | locked
  const [pointerTick, setPointerTick] = useState(false)
  const [selectedGame, setSelectedGame] = useState(minigame)
  const [podium, setPodium] = useState([])
  const [votesByPlayer, setVotesByPlayer] = useState({})
  const [voteLockedGameId, setVoteLockedGameId] = useState(null)

  const allCpu = useMemo(
    () => players.every((p) => p.type === 'cpu'),
    [players],
  )

  const wheelGames = useMemo(() => {
    const pool = getMinigamePool({
      mode,
      category: potCoins || allyName ? 'ffa' : matchup?.category || 'ffa',
      pack,
      excludeId: lastMinigameId,
    })
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 10)
    if (minigame && !shuffled.some((g) => g.id === minigame.id)) {
      shuffled[0] = minigame
    }
    return shuffled
  }, [mode, potCoins, allyName, matchup?.category, pack, lastMinigameId, minigame])

  const voteGames = useMemo(() => wheelGames.slice(0, 3), [wheelGames])
  const humanPlayers = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const nextHumanVoter = useMemo(
    () => humanPlayers.find((p) => !votesByPlayer[p.id]) || null,
    [humanPlayers, votesByPlayer],
  )

  const slices = useMemo(() => buildWheelSlices(wheelGames), [wheelGames])

  const wheelElRef = useRef(null)
  const angleRef = useRef(0)
  const lastSliceRef = useRef(-1)
  const wheelPhaseRef = useRef('spinning')
  const decelRef = useRef(null)
  const stoppedRef = useRef(false)

  // Stage 1: "MINIGAME TIME!" splash (~1.05s)
  useEffect(() => {
    if (stage !== 'splash') return undefined
    specialSpace()
    const t = setTimeout(
      () => setStage(wheelGames.length === 1 ? 'intro' : ruleset === 'pro' ? 'vote' : 'roulette'),
      1050,
    )
    return () => clearTimeout(t)
  }, [stage, ruleset, wheelGames.length])

  // Pro Rules 3-Game Vote: auto-cast CPU votes & resolve once all humans vote
  useEffect(() => {
    if (stage !== 'vote' || voteLockedGameId || voteGames.length === 0) {
      return undefined
    }
    if (nextHumanVoter) return undefined

    const finalVotes = { ...votesByPlayer }
    for (const p of players) {
      if (!finalVotes[p.id]) {
        const pick = voteGames[Math.floor(Math.random() * voteGames.length)]
        finalVotes[p.id] = pick.id
      }
    }

    const counts = new Map()
    for (const g of voteGames) counts.set(g.id, 0)
    for (const gid of Object.values(finalVotes)) {
      counts.set(gid, (counts.get(gid) || 0) + 1)
    }
    const maxVotes = Math.max(...Array.from(counts.values()))
    const topGames = voteGames.filter((g) => (counts.get(g.id) || 0) === maxVotes)
    const winnerGame = topGames[Math.floor(Math.random() * topGames.length)]

    const lockTimer = setTimeout(() => {
      setVotesByPlayer(finalVotes)
      setVoteLockedGameId(winnerGame.id)
      setSelectedGame(winnerGame)
      diceLand()
    }, 320)

    return () => clearTimeout(lockTimer)
  }, [stage, voteLockedGameId, voteGames, nextHumanVoter, votesByPlayer, players])

  // The vote lock changes state and cleans up the tally timer.
  useEffect(() => {
    if (stage !== 'vote' || !voteLockedGameId) return
    const id = setTimeout(() => setStage('intro'), 820)
    return () => clearTimeout(id)
  }, [stage, voteLockedGameId])

  // Stage 2: Smooth RAF Minigame Roulette Wheel
  useEffect(() => {
    if (stage !== 'roulette') return undefined
    let rafId = 0
    let lastTime = performance.now()
    let tickCount = 0
    let introTimer = null

    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      if (wheelPhaseRef.current === 'spinning') {
        angleRef.current += 330 * dt
        if (wheelElRef.current) {
          wheelElRef.current.style.transform = `rotate(${angleRef.current}deg)`
        }
      } else if (wheelPhaseRef.current === 'decelerating' && decelRef.current) {
        const d = decelRef.current
        const t = Math.min(1, (now - d.startTime) / d.durationMs)
        const ease = 1 - Math.pow(1 - t, 4)
        const currentAngle = d.startAngle + (d.targetAngle - d.startAngle) * ease
        angleRef.current = currentAngle

        if (wheelElRef.current) {
          wheelElRef.current.style.transform = `rotate(${currentAngle}deg)`
        }

        const sliceIdx = getSliceIndexAtTop(slices, currentAngle)
        if (sliceIdx !== lastSliceRef.current) {
          lastSliceRef.current = sliceIdx
          tickCount += 1
          diceTick(tickCount)
          setPointerTick(true)
          setTimeout(() => setPointerTick(false), 65)
        }

        if (t >= 1) {
          wheelPhaseRef.current = 'locked'
          setWheelPhase('locked')
          diceLand()
          introTimer = setTimeout(() => {
            setStage('intro')
          }, 880)
          return
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(rafId)
      if (introTimer) clearTimeout(introTimer)
    }
  }, [stage, slices])

  const triggerWheelStop = useCallback(() => {
    if (stoppedRef.current || slices.length === 0) return
    stoppedRef.current = true

    const chosen =
      minigame && slices.some((s) => s.game.id === minigame.id)
        ? minigame
        : slices[Math.floor(Math.random() * slices.length)].game

    const targetSlice =
      slices.find((s) => s.game.id === chosen.id) || slices[0]

    const startAngle = angleRef.current
    const currMod = ((startAngle % 360) + 360) % 360
    const desiredMod = (360 - targetSlice.midDeg + 360) % 360
    const forward = (desiredMod - currMod + 360) % 360
    const targetAngle = startAngle + 720 + forward

    lastSliceRef.current = getSliceIndexAtTop(slices, startAngle)
    decelRef.current = {
      startAngle,
      targetAngle,
      startTime: performance.now(),
      durationMs: allCpu ? 1450 : 1850,
    }

    setSelectedGame(chosen)
    wheelPhaseRef.current = 'decelerating'
    setWheelPhase('decelerating')
  }, [slices, minigame, allCpu])

  // Auto-stop roulette after ~0.85s (or user can tap/Space earlier)
  useEffect(() => {
    if (stage !== 'roulette') return undefined
    const t = setTimeout(() => triggerWheelStop(), allCpu ? 550 : 900)
    return () => clearTimeout(t)
  }, [stage, allCpu, triggerWheelStop])

  // Spacebar to stop wheel early
  useEffect(() => {
    if (stage !== 'roulette' || wheelPhase !== 'spinning') return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        triggerWheelStop()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [stage, wheelPhase, triggerWheelStop])

  // Auto-advance intro for all-CPU matches
  useEffect(() => {
    if (stage !== 'intro' || !allCpu) return undefined
    const t = setTimeout(() => setStage('playing'), 1050)
    return () => clearTimeout(t)
  }, [stage, allCpu])

  const activeGame = selectedGame || wheelGames[0]
  const activeCategory = activeGame?.category || 'ffa'
  const [variantSeed] = useState(() => Math.floor(Math.random() * 1000))
  const activeVariant = useMemo(() => {
    if (initialVariant) return initialVariant
    const list = activeGame?.variants || []
    if (list.length === 0) return { id: 'classic', label: 'Classic' }
    return list[variantSeed % list.length]
  }, [activeGame, initialVariant, variantSeed])

  const normalizedTeams = useMemo(() => {
    if (activeCategory === '2v2') {
      if (matchup?.teams?.good?.length && matchup?.teams?.bad?.length) {
        return {
          teamA: matchup.teams.good,
          teamB: matchup.teams.bad,
        }
      }
      const mid = Math.ceil(players.length / 2)
      return {
        teamA: players.slice(0, mid),
        teamB: players.slice(mid),
      }
    }
    if (activeCategory === '1v3') {
      if (matchup?.teams?.good?.length && matchup?.teams?.bad?.length) {
        const goodIsSolo = matchup.teams.good.length <= matchup.teams.bad.length
        return {
          solo: goodIsSolo ? matchup.teams.good[0] : matchup.teams.bad[0],
          trio: goodIsSolo ? matchup.teams.bad : matchup.teams.good,
        }
      }
      return {
        solo: players[0],
        trio: players.slice(1),
      }
    }
    return null
  }, [activeCategory, matchup, players])

  const handleFinish = useCallback(
    (rankedResults) => {
      let orderedResults = rankedResults
      if (allyAdvantagePlayerId) {
        // Apply initiator head-start (+15% score bonus / tiebreaker edge)
        const withBonus = rankedResults.map((entry, idx) => {
          const isAdv = entry.playerId === allyAdvantagePlayerId
          const baseScore =
            typeof entry.score === 'number'
              ? entry.score
              : (rankedResults.length - idx) * 10
          return {
            ...entry,
            _effScore: isAdv ? baseScore * 1.15 + 0.5 : baseScore,
          }
        })
        orderedResults = [...withBonus].sort((a, b) => b._effScore - a._effScore)
      }

      if (potCoins && potCoins > 0) {
        // VS Space pot split: 1st = 70%, 2nd = 20%, 3rd = 10%, 4th = 0%
        const shares = [0.7, 0.2, 0.1, 0]
        const awarded = orderedResults.map((entry, idx) => ({
          ...entry,
          rank: idx + 1,
          coins: Math.round(potCoins * (shares[idx] ?? 0)),
        }))
        setPodium(awarded)
        setStage('podium')
        coinGain()
        return
      }

      const isTeamMode =
        !allyName && (activeCategory === '2v2' || activeCategory === '1v3')
      const awarded = orderedResults.map((entry, idx) => {
        if (isTeamMode && typeof entry.teamWin === 'boolean') {
          return {
            ...entry,
            rank: entry.teamWin ? 1 : 2,
            coins: entry.teamWin ? 10 : 2,
          }
        }
        return {
          ...entry,
          rank: idx + 1,
          coins: MINIGAME_PAYOUTS[idx + 1] ?? 1,
        }
      })
      setPodium(awarded)
      setStage('podium')
      coinGain()
    },
    [activeCategory, allyAdvantagePlayerId, allyName, potCoins],
  )

  const handleContinue = useCallback(() => {
    const payoutMap = {}
    for (const row of podium) {
      payoutMap[row.playerId] = row.coins
    }
    onComplete(payoutMap, podium, activeGame)
  }, [podium, activeGame, onComplete])

  // Auto-continue podium for all-CPU matches
  useEffect(() => {
    if (stage !== 'podium' || !allCpu) return undefined
    const t = setTimeout(() => handleContinue(), 2000)
    return () => clearTimeout(t)
  }, [stage, allCpu, handleContinue])

  if (!activeGame) return null
  const GameComponent = activeGame.component

  const first = podium[0]
  const second = podium[1]
  const third = podium[2]
  const fourth = podium[3]
  const podiumOrder = [second, first, third].filter(Boolean)

  const matchupLabel = arcade && activeCategory !== 'ffa' ? activeCategory : allyName
    ? `ALLY SHOWDOWN · ${allyName.toUpperCase()}`
    : potCoins
      ? `VS BATTLE · POT ${potCoins} COINS`
      : matchup?.label ||
        (players.length === 4 ? '4P VS' : `${players.length}P VS`)
  const allyAdvantagePlayer = allyAdvantagePlayerId
    ? players.find((p) => p.id === allyAdvantagePlayerId)
    : null

  return (
    <div
      className="modal-backdrop festival-game" data-stage={stage}
      role="dialog"
      aria-modal="true"
      aria-label="Round Minigame"
      onPointerDown={(e) => {
        if (stage === 'roulette' && wheelPhase === 'spinning') {
          e.preventDefault()
          triggerWheelStop()
        }
      }}
    >
      {stage === 'splash' ? (
        <div className="mg-splash-banner">
          <div className="mg-splash-icon">
            <TrophyIcon size={34} />
          </div>
          <span className="mg-splash-round tabular">Round {round} Complete</span>
          <h2 className="mg-splash-title">MINIGAME TIME!</h2>
          <span className="mg-variant-badge">{matchupLabel}</span>
        </div>
      ) : (
        <div className="modal-card modal-card--minigame modal-card--animate">
          <div className="modal-header">
            <span className="modal-badge modal-badge--minigame">
              <TrophyIcon size={14} />
              <span>{arcade ? 'Arcade' : 'Round ' + round} · {matchupLabel}</span>
            </span>
            {arcade && <button className="exit-arcade" onClick={() => onComplete()}>← Arcade</button>}
            <span className="mg-name-pill">
              {stage === 'roulette'
                ? 'Selecting...'
                : stage === 'vote'
                  ? 'Vote'
                  : activeGame.name}
            </span>
          </div>

          {allyAdvantagePlayer && stage !== 'podium' && (
            <div className="ally-advantage-pill">
              <span
                className="player-dot"
                style={{ backgroundColor: allyAdvantagePlayer.color }}
              />
              <span>
                Showdown Head-Start (+15%): <strong>{allyAdvantagePlayer.name}</strong>
              </span>
            </div>
          )}

          {stage === 'vote' && (
            <div className="pro-vote-panel">
              <p className="pro-vote-prompt">
                {voteLockedGameId
                  ? `Selected: ${selectedGame?.name}!`
                  : nextHumanVoter
                    ? `${nextHumanVoter.name}, vote for the minigame:`
                    : 'Tallying CPU votes…'}
              </p>
              <div className="pro-vote-grid">
                {voteGames.map((g) => {
                  const voters = players.filter((p) => votesByPlayer[p.id] === g.id)
                  const isChosen = voteLockedGameId === g.id
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`pro-vote-card ${isChosen ? 'is-winner' : ''}`}
                      disabled={!nextHumanVoter || Boolean(voteLockedGameId)}
                      onClick={() => {
                        if (!nextHumanVoter) return
                        diceTick(2)
                        setVotesByPlayer((prev) => ({
                          ...prev,
                          [nextHumanVoter.id]: g.id,
                        }))
                      }}
                    >
                      <strong>{g.name}</strong>
                      <img src={cover(g)} width="76" height="76" alt=""/>
                      <div className="pro-vote-dots">
                        {voters.map((v) => (
                          <span
                            key={v.id}
                            className="player-dot"
                            title={v.name}
                            style={{ backgroundColor: v.color }}
                          />
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Team matchup strip for 2v2 / 1v3 in Party Mode */}
          {matchup?.teams && stage !== 'playing' && (
            <div className="matchup-teams-strip">
              <div className="matchup-team-group matchup-team-group--blue">
                {matchup.teams.good.map((p) => (
                  <span key={p.id} className="matchup-member">
                    <span
                      className="player-dot"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.name}
                  </span>
                ))}
              </div>
              <span className="matchup-vs">VS</span>
              <div className="matchup-team-group matchup-team-group--red">
                {matchup.teams.bad.map((p) => (
                  <span key={p.id} className="matchup-member">
                    <span
                      className="player-dot"
                      style={{ backgroundColor: p.color }}
                    />
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {stage === 'roulette' && (
            <div className="mg-intro">
              <div className="roulette-stage">
                <div
                  className={`roulette-pointer ${pointerTick ? 'is-ticking' : ''}`}
                  aria-hidden="true"
                />
                <div ref={wheelElRef} className="roulette-wheel-wrap">
                  <svg viewBox="0 0 240 240" className="roulette-svg">
                    <circle
                      cx="120"
                      cy="120"
                      r="112"
                      fill="#111318"
                      stroke="#F5B82E"
                      strokeWidth="3"
                    />
                    {slices.map((s) => {
                      const textPos = polarToCartesian(120, 120, 74, s.midDeg)
                      const isWinner =
                        wheelPhase === 'locked' && selectedGame?.id === s.game.id
                      return (
                        <g key={s.game.id}>
                          <path
                            d={buildSlicePath(120, 120, 108, s.startDeg, s.endDeg)}
                            fill={s.fill}
                            stroke={isWinner ? '#F5B82E' : '#111318'}
                            strokeWidth={isWinner ? '3' : '2'}
                          />
                          <title>{s.game.name}</title>
                          <rect x={textPos.x - 19} y={textPos.y - 19} width="38" height="38" fill="white" rx="6"/>
                          <image href={cover(s.game)} x={textPos.x - 17} y={textPos.y - 17} width="34" height="34"/>
                        </g>
                      )
                    })}
                    <circle
                      cx="120"
                      cy="120"
                      r="20"
                      fill="#191C24"
                      stroke="#F5B82E"
                      strokeWidth="2.5"
                    />
                  </svg>
                </div>
              </div>

              {wheelPhase === 'locked' && selectedGame ? (
                <div className="roulette-result-badge">
                  <strong>{selectedGame.name}</strong>
                  <span>Get ready!</span>
                </div>
              ) : (
                <p className="chance-prompt">
                  {wheelPhase === 'spinning'
                    ? 'Tap or press SPACE to stop the wheel!'
                    : 'Selecting minigame...'}
                </p>
              )}
            </div>
          )}

          {stage === 'intro' && (
            <div className="mg-intro">
              <img className="mg-cover" alt="" src={cover(activeGame)}/>
              <h3 className="mg-title">{activeGame.name}</h3>
              {activeVariant && (
                <span className="mg-variant-pill">
                  Variant: {activeVariant.label}
                </span>
              )}
              <p className="mg-desc">{activeGame.tagline}</p>

              <div className="mg-payout-strip" aria-label="Coin payouts">
                {activeCategory === '2v2' || activeCategory === '1v3' ? (
                  <>
                    <div className="mg-payout-chip">
                      <span className="mg-payout-rank">WIN</span>
                      <CoinIcon size={13} />
                      <span className="tabular">+10 ea</span>
                    </div>
                    <div className="mg-payout-chip">
                      <span className="mg-payout-rank">LOSE</span>
                      <CoinIcon size={13} />
                      <span className="tabular">+2 ea</span>
                    </div>
                  </>
                ) : (
                  players.map((_, idx) => {
                    const rank = idx + 1
                    const coins = MINIGAME_PAYOUTS[rank] ?? 1
                    return (
                      <div key={rank} className="mg-payout-chip">
                        <span className="mg-payout-rank">#{rank}</span>
                        <CoinIcon size={13} />
                        <span className="tabular">+{coins}</span>
                      </div>
                    )
                  })
                )}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => setStage('playing')}
              >
                Start Minigame
              </button>
            </div>
          )}

          {stage === 'playing' && (
            <div
              className="mg-stage-frame"
              style={{ backgroundImage: `url(${stageArt(activeGame)})` }}
            >
              <div className="mg-stage-content">
                {activeVariant && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
                    <span className="mg-variant-pill">{activeVariant.label}</span>
                  </div>
                )}
                <GameComponent
                  players={players}
                  category={activeCategory}
                  teams={normalizedTeams}
                  variant={activeVariant}
                  onFinish={handleFinish}
                />
              </div>
            </div>
          )}

          {stage === 'podium' && (
            <div className="mg-podium">
              <h3 className="mg-title">Minigame Podium</h3>

              <div
                className={`podium-stage podium-stage--${podiumOrder.length}`}
                aria-label="Stepped podium results"
              >
                {podiumOrder.map((row) => {
                  const p = players.find((x) => x.id === row.playerId)
                  if (!p) return null
                  const newTotal = p.coins + row.coins
                  const pIndex = players.findIndex((x) => x.id === p.id)
                  const tier =
                    row.rank === 1 ? 'gold' : row.rank === 2 ? 'silver' : 'bronze'

                  return (
                    <div
                      key={row.playerId}
                      className={`podium-col podium-col--${tier}`}
                    >
                      <div className="podium-avatar-wrap">
                        {row.rank === 1 && (
                          <span className="podium-crown" aria-hidden="true">
                            <CrownIcon size={16} />
                          </span>
                        )}
                        <span
                          className="podium-avatar"
                          style={{ backgroundColor: p.color }}
                        >
                          {pIndex + 1}
                        </span>
                      </div>

                      <div className="podium-name">{p.name}</div>
                      <div className="podium-score tabular">{row.scoreLabel}</div>

                      <div className={`podium-block podium-block--${tier}`}>
                        <span className="podium-rank tabular">#{row.rank}</span>
                        <span className="podium-gain tabular">
                          <CoinIcon size={13} /> +{row.coins}
                        </span>
                        <span className="podium-total tabular">
                          Total {newTotal}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>

              {fourth && (() => {
                const p4 = players.find((x) => x.id === fourth.playerId)
                if (!p4) return null
                return (
                  <div className="podium-fourth-row">
                    <span className="standing-rank tabular">#{fourth.rank}</span>
                    <span
                      className="player-dot"
                      style={{ backgroundColor: p4.color }}
                    />
                    <span className="standing-name">{p4.name}</span>
                    <span className="standing-pos tabular">
                      {fourth.scoreLabel}
                    </span>
                    <span className="standing-coins tabular">
                      <CoinIcon size={12} /> +{fourth.coins}
                    </span>
                    <span className="podium-fourth-total tabular">
                      ({p4.coins + fourth.coins})
                    </span>
                  </div>
                )
              })()}

              {arcade && <button className="btn btn-secondary btn-full" onClick={() => setStage('playing')}>Play again</button>}
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={handleContinue}
              >
                {arcade ? 'Back to arcade' : 'Continue'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
