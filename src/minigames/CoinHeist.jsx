import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CoinIcon, ShieldIcon } from '../components/Icons'
import { coinGain, coinLose, diceTick } from '../engine/sound'

const DURATION_MS = 10000

export default function CoinHeist({ players, teams, onFinish }) {
  const { solo, trio } = useMemo(() => {
    if (teams?.solo && teams?.trio?.length) return teams
    return { solo: players[0], trio: players.slice(1) }
  }, [players, teams])

  const humanIsSolo = solo?.type === 'human'
  const humanDefender = useMemo(
    () => trio.find((p) => p.type === 'human') || null,
    [trio],
  )

  const [timeMs, setTimeMs] = useState(DURATION_MS)
  const [heistScore, setHeistScore] = useState(0)
  const [defenseScore, setDefenseScore] = useState(0)
  const [chestLane, setChestLane] = useState(1)
  const [shieldLane, setShieldLane] = useState(0)
  const [laneFlash, setLaneFlash] = useState({ lane: -1, kind: '' })

  const heistRef = useRef(0)
  const defenseRef = useRef(0)
  const chestLaneRef = useRef(1)
  const shieldLaneRef = useRef(0)
  const finishedRef = useRef(false)

  const spawnNextChest = useCallback((prevLane) => {
    let next = Math.floor(Math.random() * 4)
    if (next === prevLane) next = (next + 1) % 4
    chestLaneRef.current = next
    setChestLane(next)
  }, [])

  const finishMatch = useCallback(() => {
    if (finishedRef.current) return
    finishedRef.current = true
    const soloWon = heistRef.current > defenseRef.current
    const rows = [
      {
        playerId: solo.id,
        score: heistRef.current,
        teamWin: soloWon,
        detail: `Heist ${heistRef.current} pts`,
      },
      ...trio.map((p) => ({
        playerId: p.id,
        score: defenseRef.current,
        teamWin: !soloWon,
        detail: `Defense ${defenseRef.current} pts`,
      })),
    ]
    rows.sort((a, b) => Number(b.teamWin) - Number(a.teamWin))
    onFinish(rows)
  }, [onFinish, solo, trio])

  const triggerLaneAction = useCallback(
    (laneIdx) => {
      if (finishedRef.current) return

      if (humanIsSolo) {
        if (laneIdx === chestLaneRef.current) {
          if (laneIdx === shieldLaneRef.current) {
            // Blocked by Trio shield!
            defenseRef.current += 2
            setDefenseScore(defenseRef.current)
            coinLose()
            setLaneFlash({ lane: laneIdx, kind: 'block' })
          } else {
            heistRef.current += 2
            setHeistScore(heistRef.current)
            coinGain()
            setLaneFlash({ lane: laneIdx, kind: 'steal' })
          }
          spawnNextChest(laneIdx)
        } else {
          diceTick(laneIdx)
        }
      } else {
        // Human is Trio defender: snap shield to tapped lane
        shieldLaneRef.current = laneIdx
        setShieldLane(laneIdx)
        if (laneIdx === chestLaneRef.current) {
          defenseRef.current += 2
          setDefenseScore(defenseRef.current)
          coinGain()
          setLaneFlash({ lane: laneIdx, kind: 'block' })
          spawnNextChest(laneIdx)
        } else {
          diceTick(laneIdx)
        }
      }
      setTimeout(() => setLaneFlash({ lane: -1, kind: '' }), 220)
    },
    [humanIsSolo, spawnNextChest],
  )

  // Keyboard 1-4 support
  useEffect(() => {
    function onKeyDown(e) {
      if (e.repeat) return
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)
      if (idx !== -1) {
        e.preventDefault()
        triggerLaneAction(idx)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [triggerLaneAction])

  // Countdown timer
  useEffect(() => {
    const start = performance.now()
    const interval = setInterval(() => {
      if (finishedRef.current) return
      const left = Math.max(0, DURATION_MS - (performance.now() - start))
      setTimeMs(left)
      if (left <= 0) finishMatch()
    }, 80)
    return () => clearInterval(interval)
  }, [finishMatch])

  // CPU opposing side AI
  useEffect(() => {
    const oppDiff = humanIsSolo
      ? trio[0]?.difficulty || 'normal'
      : solo?.difficulty || 'normal'
    const tickMs = oppDiff === 'hard' ? 680 : oppDiff === 'easy' ? 1150 : 880

    const interval = setInterval(() => {
      if (finishedRef.current) return
      if (humanIsSolo) {
        // CPU Trio moves shield lane & occasionally intercepts
        const smart = oppDiff === 'hard' ? 0.45 : oppDiff === 'easy' ? 0.18 : 0.3
        const nextShield =
          Math.random() < smart
            ? chestLaneRef.current
            : Math.floor(Math.random() * 4)
        shieldLaneRef.current = nextShield
        setShieldLane(nextShield)
        if (nextShield === chestLaneRef.current && Math.random() < 0.4) {
          defenseRef.current += 2
          setDefenseScore(defenseRef.current)
          setLaneFlash({ lane: nextShield, kind: 'block' })
          spawnNextChest(nextShield)
        }
      } else {
        // CPU Solo tries to snatch unshielded vault chests
        if (chestLaneRef.current !== shieldLaneRef.current) {
          const snatchChance =
            oppDiff === 'hard' ? 0.72 : oppDiff === 'easy' ? 0.36 : 0.54
          if (Math.random() < snatchChance) {
            heistRef.current += 2
            setHeistScore(heistRef.current)
            coinLose()
            setLaneFlash({ lane: chestLaneRef.current, kind: 'steal' })
            spawnNextChest(chestLaneRef.current)
          }
        }
      }
    }, tickMs)
    return () => clearInterval(interval)
  }, [humanIsSolo, solo?.difficulty, spawnNextChest, trio])

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-turn-badge tabular">
          Heist ({solo?.name}): <strong>{heistScore}</strong>
        </span>
        <span className="charge-timer tabular">
          {(timeMs / 1000).toFixed(1)}s
        </span>
        <span className="mg-turn-badge tabular">
          Defense: <strong>{defenseScore}</strong>
        </span>
      </div>

      <p className="mg-prompt">
        {humanIsSolo
          ? 'Tap the golden Vault Chest lane (or 1–4) before the Trio blocks it!'
          : `${humanDefender?.name || 'Trio'}: Tap the Vault Chest lane (or 1–4) to slam the shield & block steals!`}
      </p>

      <div className="heist-lanes" role="group" aria-label="Coin Heist 4 lanes">
        {[0, 1, 2, 3].map((laneIdx) => {
          const hasChest = chestLane === laneIdx
          const hasShield = shieldLane === laneIdx
          const flash = laneFlash.lane === laneIdx ? laneFlash.kind : ''
          return (
            <button
              key={laneIdx}
              type="button"
              className={`bevel-tile heist-lane ${hasChest ? 'has-chest' : ''} ${hasShield ? 'has-shield' : ''} ${flash ? `flash-${flash}` : ''}`}
              onPointerDown={(e) => {
                e.preventDefault()
                triggerLaneAction(laneIdx)
              }}
            >
              <span className="heist-lane-key">{laneIdx + 1}</span>
              <div className="heist-lane-icon">
                {hasChest ? (
                  <CoinIcon size={30} />
                ) : (
                  <span className="heist-empty">·</span>
                )}
              </div>
              <div className="heist-shield-bar">
                {hasShield && (
                  <span className="heist-shield-pill">
                    <ShieldIcon size={13} />
                    <span>BLOCK</span>
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
