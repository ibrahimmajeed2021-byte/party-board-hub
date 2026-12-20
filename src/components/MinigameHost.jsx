import { useCallback, useEffect, useMemo, useState } from 'react'
import { MINIGAME_PAYOUTS } from '../config/economy'
import { coinGain, specialSpace } from '../engine/sound'
import { CoinIcon, CrownIcon, TrophyIcon } from './Icons'

export default function MinigameHost({ round, players, minigame, onComplete }) {
  const [stage, setStage] = useState('splash') // splash | intro | playing | podium
  const [podium, setPodium] = useState([])

  const allCpu = useMemo(
    () => players.every((p) => p.type === 'cpu'),
    [players],
  )

  // "MINIGAME TIME!" splash (~1.1s) with chime SFX
  useEffect(() => {
    if (stage !== 'splash') return undefined
    specialSpace()
    const t = setTimeout(() => setStage('intro'), 1100)
    return () => clearTimeout(t)
  }, [stage])

  // Auto-advance intro for all-CPU matches
  useEffect(() => {
    if (stage !== 'intro' || !allCpu) return undefined
    const t = setTimeout(() => setStage('playing'), 1150)
    return () => clearTimeout(t)
  }, [stage, allCpu])

  const handleFinish = useCallback((rankedResults) => {
    const awarded = rankedResults.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
      coins: MINIGAME_PAYOUTS[idx + 1] ?? 1,
    }))
    setPodium(awarded)
    setStage('podium')
    coinGain()
  }, [])

  const handleContinue = useCallback(() => {
    const payoutMap = {}
    for (const row of podium) {
      payoutMap[row.playerId] = row.coins
    }
    onComplete(payoutMap, podium)
  }, [podium, onComplete])

  // Auto-continue podium for all-CPU matches
  useEffect(() => {
    if (stage !== 'podium' || !allCpu) return undefined
    const t = setTimeout(() => handleContinue(), 2200)
    return () => clearTimeout(t)
  }, [stage, allCpu, handleContinue])

  if (!minigame) return null
  const GameComponent = minigame.component

  // Stepped podium slots: [2nd (left), 1st (center), 3rd (right)]
  const first = podium[0]
  const second = podium[1]
  const third = podium[2]
  const fourth = podium[3]
  const podiumOrder = [second, first, third].filter(Boolean)

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Round Minigame"
    >
      {stage === 'splash' ? (
        <div className="mg-splash-banner">
          <div className="mg-splash-icon">
            <TrophyIcon size={34} />
          </div>
          <span className="mg-splash-round tabular">Round {round} Complete</span>
          <h2 className="mg-splash-title">MINIGAME TIME!</h2>
        </div>
      ) : (
        <div className="modal-card modal-card--minigame modal-card--animate">
          <div className="modal-header">
            <span className="modal-badge modal-badge--minigame">
              <TrophyIcon size={14} />
              <span>Round {round} Minigame</span>
            </span>
            <span className="mg-name-pill">{minigame.name}</span>
          </div>

          {stage === 'intro' && (
            <div className="mg-intro">
              <h3 className="mg-title">{minigame.name}</h3>
              <p className="mg-desc">{minigame.tagline}</p>

              <div className="mg-payout-strip" aria-label="Coin payouts">
                {players.map((_, idx) => {
                  const rank = idx + 1
                  const coins = MINIGAME_PAYOUTS[rank] ?? 1
                  return (
                    <div key={rank} className="mg-payout-chip">
                      <span className="mg-payout-rank">#{rank}</span>
                      <CoinIcon size={13} />
                      <span className="tabular">+{coins}</span>
                    </div>
                  )
                })}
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
            <GameComponent players={players} onFinish={handleFinish} />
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
                    <span className="standing-rank tabular">#4</span>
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

              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={handleContinue}
              >
                Continue to Round {round + 1}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
