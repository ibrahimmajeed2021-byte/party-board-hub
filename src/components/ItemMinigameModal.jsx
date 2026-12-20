import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getShopItemsForMode,
  MAX_ITEMS_PER_PLAYER,
  pickRandomModeItem,
} from '../config/economy'
import { coinGain, coinLose, diceTick, specialSpace } from '../engine/sound'
import { CoinIcon, GiftIcon, ItemIcon } from './Icons'

const TARGET_GOAL = 5
const TARGET_DURATION_MS = 7000

function pickDistinctModeItems(mode, count, isTrailing) {
  const pool = getShopItemsForMode(mode)
  const chosen = []
  const usedIds = new Set()

  // First pick uses trailing-weighted helper
  const first = pickRandomModeItem(mode, isTrailing)
  if (first) {
    chosen.push(first)
    usedIds.add(first.id)
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.5)
  for (const item of shuffled) {
    if (chosen.length >= count) break
    if (!usedIds.has(item.id)) {
      chosen.push(item)
      usedIds.add(item.id)
    }
  }
  return chosen
}

function generateTargetCells() {
  const cells = Array.from({ length: 9 }, () => null)
  const goodIdx = Math.floor(Math.random() * 9)
  cells[goodIdx] = 'target'
  if (Math.random() < 0.55) {
    let bombIdx = Math.floor(Math.random() * 9)
    if (bombIdx === goodIdx) bombIdx = (goodIdx + 1) % 9
    cells[bombIdx] = 'bomb'
  }
  return cells
}

function resolveReward(player, wonItem) {
  const bagFull = (player.items?.length || 0) >= MAX_ITEMS_PER_PLAYER
  if (!wonItem) {
    return {
      wonItemId: null,
      bonusCoins: 2,
      headline: 'Missed the Goal (+2 Coins)',
      summary: `${player.name} missed the Item Challenge (+2 consolation coins).`,
    }
  }
  if (bagFull) {
    return {
      wonItemId: null,
      bonusCoins: 6,
      headline: 'Bag Full (3/3) → +6 Coins!',
      summary: `${player.name} won ${wonItem.name}, converted to +6 coins (bag full)!`,
    }
  }
  return {
    wonItemId: wonItem.id,
    bonusCoins: 0,
    headline: `Won ${wonItem.name}!`,
    summary: `${player.name} won ${wonItem.name} from the Item Minigame!`,
  }
}

export default function ItemMinigameModal({
  mode,
  player,
  isTrailing = false,
  onComplete,
}) {
  const [gameKind] = useState(() =>
    Math.random() < 0.5 ? 'shuffle' : 'target',
  )
  const [shuffleItems] = useState(() =>
    pickDistinctModeItems(mode, 3, isTrailing),
  )
  const featuredItem = shuffleItems[0]

  // Shared result state
  const [result, setResult] = useState(null)
  const completedRef = useRef(false)

  // Game A: Item Shuffle state
  const [shufflePhase, setShufflePhase] = useState('reveal') // reveal | shuffling | pick | opened
  const [boxSlots, setBoxSlots] = useState([0, 1, 2]) // boxIndex -> visual column (0, 1, 2)
  const [boxArcY, setBoxArcY] = useState([0, 0, 0]) // subtle curved swap arc offset
  const [pickedBoxIdx, setPickedBoxIdx] = useState(null)

  // Game B: Target Challenge state
  const [targetPhase, setTargetPhase] = useState('intro') // intro | playing | done
  const [targetTimeMs, setTargetTimeMs] = useState(TARGET_DURATION_MS)
  const [targetHits, setTargetHits] = useState(0)
  const [targetCells, setTargetCells] = useState(() => generateTargetCells())
  const [targetPops, setTargetPops] = useState({})

  const isCpu = player?.type === 'cpu'

  const finishWith = useCallback(
    (rewardObj, cpuHoldMs = 1750) => {
      if (completedRef.current) return
      completedRef.current = true
      setResult(rewardObj)
      if (rewardObj.wonItemId) specialSpace()
      else coinGain()

      // CPUs auto-continue after a readable hold; Humans tap Continue / Space
      if (isCpu) {
        setTimeout(() => {
          onComplete(rewardObj)
        }, cpuHoldMs)
      }
    },
    [isCpu, onComplete],
  )

  // Space / Enter to continue for Humans once result is shown
  useEffect(() => {
    if (isCpu || !result) return undefined
    function onKeyDown(e) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault()
        onComplete(result)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCpu, onComplete, result])

  // CPU simulated readable flow
  const cpuWinChance = useMemo(() => {
    if (player?.difficulty === 'easy') return 0.45
    if (player?.difficulty === 'hard') return 0.85
    return 0.65
  }, [player])

  useEffect(() => {
    if (!player || !isCpu) return undefined
    const t = setTimeout(() => {
      const won = Math.random() < cpuWinChance
      const picked = won ? featuredItem : null
      finishWith(resolveReward(player, picked), 1750)
    }, 820)
    return () => clearTimeout(t)
  }, [player, isCpu, cpuWinChance, featuredItem, finishWith])

  // ===== Game A: Item Shuffle timers =====
  useEffect(() => {
    if (isCpu || gameKind !== 'shuffle') return undefined
    if (shufflePhase !== 'reveal') return undefined
    const t = setTimeout(() => {
      setShufflePhase('shuffling')
    }, 1550)
    return () => clearTimeout(t)
  }, [isCpu, gameKind, shufflePhase])

  useEffect(() => {
    if (isCpu || gameKind !== 'shuffle') return undefined
    if (shufflePhase !== 'shuffling') return undefined

    let swapCount = 0
    const totalSwaps = 6
    const interval = setInterval(() => {
      swapCount += 1
      diceTick(swapCount)
      const a = Math.floor(Math.random() * 3)
      let b = Math.floor(Math.random() * 3)
      if (b === a) b = (a + 1) % 3

      // Curved arc depth offset while swapping
      const arcs = [0, 0, 0]
      arcs[a] = -10
      arcs[b] = 10
      setBoxArcY(arcs)
      setTimeout(() => setBoxArcY([0, 0, 0]), 220)

      setBoxSlots((prev) => {
        const next = [...prev]
        const tmp = next[a]
        next[a] = next[b]
        next[b] = tmp
        return next
      })
      if (swapCount >= totalSwaps) {
        clearInterval(interval)
        setTimeout(() => setShufflePhase('pick'), 300)
      }
    }, 390)

    return () => clearInterval(interval)
  }, [isCpu, gameKind, shufflePhase])

  const handlePickSlot = useCallback(
    (visualSlot) => {
      if (isCpu || gameKind !== 'shuffle' || shufflePhase !== 'pick') return
      const boxIdx = boxSlots.indexOf(visualSlot)
      if (boxIdx === -1) return
      setPickedBoxIdx(boxIdx)
      setShufflePhase('opened')
      const item = shuffleItems[boxIdx]
      finishWith(resolveReward(player, item), 1150)
    },
    [isCpu, gameKind, shufflePhase, boxSlots, shuffleItems, player, finishWith],
  )

  // Keyboard 1-3 for Item Shuffle
  useEffect(() => {
    if (isCpu || gameKind !== 'shuffle' || shufflePhase !== 'pick') return undefined
    function onKeyDown(e) {
      const n = Number(e.key)
      if (n >= 1 && n <= 3) {
        handlePickSlot(n - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCpu, gameKind, shufflePhase, handlePickSlot])

  // ===== Game B: Target Challenge timers =====
  useEffect(() => {
    if (isCpu || gameKind !== 'target' || targetPhase !== 'intro') return undefined
    const t = setTimeout(() => {
      setTargetPhase('playing')
    }, 1250)
    return () => clearTimeout(t)
  }, [isCpu, gameKind, targetPhase])

  useEffect(() => {
    if (isCpu || gameKind !== 'target' || targetPhase !== 'playing') return undefined
    const start = performance.now()

    const clock = setInterval(() => {
      const rem = Math.max(0, TARGET_DURATION_MS - (performance.now() - start))
      setTargetTimeMs(rem)
      if (rem <= 0) {
        clearInterval(clock)
        setTargetPhase('done')
        finishWith(resolveReward(player, null), 1050)
      }
    }, 75)

    const spawner = setInterval(() => {
      setTargetCells(generateTargetCells())
    }, 620)

    return () => {
      clearInterval(clock)
      clearInterval(spawner)
    }
  }, [isCpu, gameKind, targetPhase, player, finishWith])

  const handleTargetCell = useCallback(
    (idx) => {
      if (isCpu || gameKind !== 'target' || targetPhase !== 'playing') return
      const kind = targetCells[idx]
      if (!kind) return

      setTargetCells((prev) => {
        const next = [...prev]
        next[idx] = null
        return next
      })

      if (kind === 'target') {
        coinGain()
        setTargetPops((prev) => ({ ...prev, [idx]: { text: '+1', kind: 'good' } }))
        const nextHits = targetHits + 1
        setTargetHits(nextHits)
        if (nextHits >= TARGET_GOAL) {
          setTargetPhase('done')
          finishWith(resolveReward(player, featuredItem), 1100)
        }
      } else {
        coinLose()
        setTargetPops((prev) => ({ ...prev, [idx]: { text: '-1', kind: 'bad' } }))
        setTargetHits((h) => Math.max(0, h - 1))
      }
      setTimeout(() => {
        setTargetPops((prev) => {
          const next = { ...prev }
          delete next[idx]
          return next
        })
      }, 420)
    },
    [
      isCpu,
      gameKind,
      targetPhase,
      targetCells,
      targetHits,
      player,
      featuredItem,
      finishWith,
    ],
  )

  // Keyboard 1-9 for Target Challenge
  useEffect(() => {
    if (isCpu || gameKind !== 'target' || targetPhase !== 'playing') return undefined
    function onKeyDown(e) {
      const n = Number(e.key)
      if (n >= 1 && n <= 9) {
        handleTargetCell(n - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isCpu, gameKind, targetPhase, handleTargetCell])

  if (!player) return null

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Item Space Minigame"
    >
      <div className="modal-card modal-card--item-mg modal-card--animate">
        <div className="modal-header">
          <span className="modal-badge modal-badge--item">
            <GiftIcon size={14} />
            <span>
              Item Space ·{' '}
              {gameKind === 'shuffle' ? 'Item Shuffle' : 'Target Challenge'}
            </span>
          </span>
          <div className="modal-player-tag">
            <span
              className="player-dot"
              style={{ backgroundColor: player.color }}
            />
            <span>{player.name}</span>
          </div>
        </div>

        {isCpu ? (
          <div className="item-mg-cpu">
            {!result ? (
              <p className="mg-instruction">
                {player.name} ({player.difficulty}) is playing{' '}
                {gameKind === 'shuffle' ? 'Item Shuffle' : 'Target Challenge'}...
              </p>
            ) : (
              <div className="roulette-result-badge item-cpu-result">
                <span className="shop-item-pedestal">
                  {result.wonItemId ? (
                    <ItemIcon itemId={result.wonItemId} size={20} />
                  ) : (
                    <CoinIcon size={20} />
                  )}
                </span>
                <strong>
                  {player.name}: {result.headline}
                </strong>
                <span>{result.summary}</span>
              </div>
            )}
          </div>
        ) : gameKind === 'shuffle' ? (
          <div className="mg-stage">
            <p className="mg-instruction">
              {shufflePhase === 'reveal' && 'Memorize the 3 items!'}
              {shufflePhase === 'shuffling' && 'Watch the boxes closely...'}
              {shufflePhase === 'pick' && 'Pick a box! (Tap or press 1–3)'}
              {shufflePhase === 'opened' && (result?.headline || 'Opened!')}
            </p>

            <div className="shuffle-stage shuffle-stage--3d">
              {shuffleItems.map((item, boxIdx) => {
                const slot = boxSlots[boxIdx]
                const arcY = boxArcY[boxIdx] || 0
                const isOpen =
                  shufflePhase === 'reveal' ||
                  (shufflePhase === 'opened' && pickedBoxIdx === boxIdx)
                const isPickable = shufflePhase === 'pick'

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`shuffle-box shuffle-box--3d ${isOpen ? 'is-open' : 'is-closed'} ${isPickable ? 'is-pickable' : ''}`}
                    style={{
                      transform: `translateX(${slot * 100}%) translateY(${arcY}px)`,
                      zIndex: arcY > 0 ? 4 : arcY < 0 ? 1 : 2,
                    }}
                    disabled={!isPickable}
                    onPointerDown={(e) => {
                      if (!isPickable) return
                      e.preventDefault()
                      handlePickSlot(slot)
                    }}
                  >
                    <div className="shuffle-box-inner">
                      <span
                        className={`shuffle-lid ${isOpen ? 'is-open' : ''}`}
                        aria-hidden="true"
                      />
                      {isOpen ? (
                        <>
                          <span className="shuffle-item-icon">
                            <ItemIcon itemId={item.id} size={22} />
                          </span>
                          <span className="shuffle-item-name">{item.name}</span>
                        </>
                      ) : (
                        <>
                          <GiftIcon size={22} />
                          <span className="shuffle-slot-num tabular">
                            {isPickable ? slot + 1 : '?'}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>

            {result && (
              <div className="roulette-result-badge">
                <strong>{result.headline}</strong>
                <span>{result.summary}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="mg-stage">
            <div className="item-prize-strip">
              <span className="shop-item-icon">
                <ItemIcon itemId={featuredItem?.id} size={18} />
              </span>
              <span>
                Hit <strong>{TARGET_GOAL} green targets</strong> in{' '}
                <strong>7s</strong> to win{' '}
                <strong>{featuredItem?.name}</strong>!
              </span>
            </div>

            {targetPhase === 'intro' ? (
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => setTargetPhase('playing')}
              >
                Start Challenge
              </button>
            ) : (
              <>
                <div className="charge-header">
                  <span className="mg-step-pill tabular">
                    Hits {targetHits}/{TARGET_GOAL}
                  </span>
                  <span className="charge-timer tabular">
                    {(targetTimeMs / 1000).toFixed(1)}s
                  </span>
                </div>

                <div
                  className="memory-grid"
                  role="group"
                  aria-label="Target Challenge grid"
                >
                  {targetCells.map((kind, idx) => {
                    const pop = targetPops[idx]
                    return (
                      <button
                        key={idx}
                        type="button"
                        className={`bevel-tile target-cell ${kind === 'target' ? 'target-cell--good' : ''} ${kind === 'bomb' ? 'target-cell--bomb' : ''}`}
                        disabled={targetPhase !== 'playing'}
                        onPointerDown={(e) => {
                          e.preventDefault()
                          handleTargetCell(idx)
                        }}
                      >
                        <span className="target-cell-glyph">
                          {kind === 'target'
                            ? '+1'
                            : kind === 'bomb'
                              ? '×'
                              : idx + 1}
                        </span>
                        {pop && (
                          <span
                            className={`mg-pop-float mg-pop-float--${pop.kind} tabular`}
                          >
                            {pop.text}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {result && (
              <div className="roulette-result-badge">
                <strong>{result.headline}</strong>
                <span>
                  {result.bonusCoins > 0 && (
                    <CoinIcon size={13} className="inline-coin" />
                  )}{' '}
                  {result.summary}
                </span>
                {!isCpu && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ marginTop: 8 }}
                    onClick={() => onComplete(result)}
                  >
                    Continue
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
