import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, diceLand } from '../engine/sound'

const TOTAL_ROUNDS = 3

const TRY_PROFILES = [
  { id: 'steady', label: 'Steady', speed: 1.55, zoneWidth: 18, bonus: 0 },
  { id: 'fast', label: 'Fast', speed: 2.35, zoneWidth: 18, bonus: 10 },
  { id: 'narrow', label: 'Narrow Sweet Spot (+20)', speed: 1.9, zoneWidth: 11, bonus: 20 },
]

function simulateCpuStopBar(difficulty) {
  if (difficulty === 'easy') return 130 + Math.floor(Math.random() * 80)
  if (difficulty === 'hard') return 240 + Math.floor(Math.random() * 55)
  return 185 + Math.floor(Math.random() * 75)
}

export default function StopTheBar({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  ) // ready | running | pause | done | cpuOnly
  const [roundNum, setRoundNum] = useState(1)
  const [markerPct, setMarkerPct] = useState(10)
  const [totalPts, setTotalPts] = useState(0)
  const [lastHit, setLastHit] = useState('')
  const [bullseyeFlash, setBullseyeFlash] = useState(false)
  const [scoresMap, setScoresMap] = useState({})
  const [cpuLivePts, setCpuLivePts] = useState(() =>
    Object.fromEntries(
      players.filter((p) => p.type === 'cpu').map((p) => [p.id, 0]),
    ),
  )

  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])
  const cpuLiveRef = useRef(cpuLivePts)
  useEffect(() => {
    cpuLiveRef.current = cpuLivePts
  }, [cpuLivePts])

  const markerRef = useRef(10)
  const scoresMapRef = useRef(scoresMap)
  useEffect(() => {
    scoresMapRef.current = scoresMap
  }, [scoresMap])

  const activeHuman = humans[humanIdx]

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          const pts =
            p.type === 'human'
              ? finalHumans[p.id] ?? 0
              : cpuLiveRef.current[p.id] || simulateCpuStopBar(p.difficulty)
          return {
            playerId: p.id,
            scoreValue: pts,
            scoreLabel: `${pts} pts`,
          }
        })
        .sort((a, b) => b.scoreValue - a.scoreValue)
      onFinish(ranked)
    },
    [players, onFinish],
  )

  useEffect(() => {
    if (phase !== 'cpuOnly') return undefined
    const t = setTimeout(() => finalize({}), 850)
    return () => clearTimeout(t)
  }, [phase, finalize])

  const currentProfile = TRY_PROFILES[(roundNum - 1) % TRY_PROFILES.length]

  // Smooth sweeping marker loop
  useEffect(() => {
    if (phase !== 'running') return undefined
    let rafId = 0
    const speed = currentProfile.speed
    const start = performance.now()

    function tick(now) {
      const elapsedSec = (now - start) / 1000
      // Triangle wave between 4% and 96%
      const wave = Math.abs(((elapsedSec * speed) % 2) - 1)
      const pct = 4 + wave * 92
      markerRef.current = pct
      setMarkerPct(pct)
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [phase, currentProfile.speed])

  const handleStop = useCallback(() => {
    if (phase === 'ready') {
      setPhase('running')
      return
    }
    if (phase !== 'running' || !activeHuman) return

    const distFromCenter = Math.abs(markerRef.current - 50)
    const halfZone = currentProfile.zoneWidth / 2
    const inSweetSpot = distFromCenter <= halfZone
    const basePts = Math.max(0, Math.round(100 - distFromCenter * 2.4))
    const roundPts = basePts + (inSweetSpot ? currentProfile.bonus : 0)
    diceLand()
    if (inSweetSpot) {
      coinGain()
      setBullseyeFlash(true)
      setTimeout(() => setBullseyeFlash(false), 520)
    }

    // Advance live CPU scores for this try
    if (humanIdx === 0 && cpus.length > 0) {
      setCpuLivePts((prev) => {
        const next = { ...prev }
        for (const cpu of cpus) {
          const perTry =
            cpu.difficulty === 'hard'
              ? 78 + Math.floor(Math.random() * 22)
              : cpu.difficulty === 'easy'
                ? 42 + Math.floor(Math.random() * 34)
                : 62 + Math.floor(Math.random() * 28)
          next[cpu.id] = (next[cpu.id] || 0) + perTry
        }
        return next
      })
    }

    const nextTotal = totalPts + roundPts
    setTotalPts(nextTotal)
    setLastHit(
      roundPts >= 88
        ? `Bullseye! +${roundPts}`
        : roundPts >= 65
          ? `Nice! +${roundPts}`
          : `+${roundPts} pts`,
    )
    setPhase('pause')

    setTimeout(() => {
      if (roundNum < TOTAL_ROUNDS) {
        setRoundNum((r) => r + 1)
        setPhase('running')
      } else {
        const nextMap = { ...scoresMapRef.current, [activeHuman.id]: nextTotal }
        setScoresMap(nextMap)
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setRoundNum(1)
          setTotalPts(0)
          setLastHit('')
          setPhase('ready')
        } else {
          setPhase('done')
          finalize(nextMap)
        }
      }
    }, 620)
  }, [phase, activeHuman, totalPts, roundNum, humanIdx, humans.length, cpus, currentProfile.zoneWidth, currentProfile.bonus, finalize])

  useEffect(() => {
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleStop()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleStop])

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">Simulating CPU timing scores...</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      {activeHuman && (
        <div className="charge-header">
          <div className="mg-turn-banner">
            <span
              className="player-dot"
              style={{ backgroundColor: activeHuman.color }}
            />
            <span>{activeHuman.name}</span>
          </div>
          <span className="mg-step-pill tabular">
            Try {roundNum}/{TOTAL_ROUNDS} · {totalPts} pts
          </span>
        </div>
      )}

      <span className="mg-variant-badge">{currentProfile.label}</span>

      <div
        className={`stopbar-track stopbar-track--3d ${bullseyeFlash ? 'is-bullseye' : ''}`}
        aria-label="Timing bar"
      >
        <div
          className="stopbar-sweetspot"
          style={{
            left: `${50 - currentProfile.zoneWidth / 2}%`,
            width: `${currentProfile.zoneWidth}%`,
          }}
        />
        <div
          className="stopbar-marker"
          style={{ left: `${markerPct}%` }}
        />
      </div>

      {lastHit && <div className="stopbar-feedback tabular">{lastHit}</div>}

      {cpus.length > 0 && (
        <div className="cpu-live-strip" aria-label="Live CPU scores">
          {cpus.map((cpu) => (
            <div key={cpu.id} className="cpu-live-pill">
              <span
                className="player-dot"
                style={{ backgroundColor: cpu.color }}
              />
              <span>{cpu.name}</span>
              <strong className="tabular">{cpuLivePts[cpu.id] || 0}</strong>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        className="btn btn-primary charge-btn"
        disabled={phase === 'pause' || phase === 'done'}
        onPointerDown={(e) => {
          e.preventDefault()
          handleStop()
        }}
      >
        {phase === 'ready'
          ? `Start ${activeHuman?.name}`
          : 'STOP! (Tap or Space)'}
      </button>

      <p className="mg-hint">
        Stop the marker inside the green sweet spot across 3 tries.
      </p>
    </div>
  )
}
