import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose, diceLand, diceTick } from '../engine/sound'

const DURATION_MS = 10000

function pickRandomCell(exclude = -1) {
  let c = Math.floor(Math.random() * 9)
  if (c === exclude) c = (c + 1) % 9
  return c
}

export default function SpotlightDodge({ players, teams, onFinish }) {
  const { solo, trio } = useMemo(() => {
    if (teams?.solo && teams?.trio?.length) return teams
    return { solo: players[0], trio: players.slice(1) }
  }, [players, teams])

  const humanIsSolo = solo?.type === 'human'
  const humanRunner = useMemo(
    () => trio.find((p) => p.type === 'human') || null,
    [trio],
  )

  const [timeMs, setTimeMs] = useState(DURATION_MS)
  const [spotlightCell, setSpotlightCell] = useState(4)
  const [flashCell, setFlashCell] = useState(-1)
  const [runners, setRunners] = useState(() =>
    trio.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      type: p.type,
      difficulty: p.difficulty,
      cell: (idx * 3) % 9,
      caught: false,
    })),
  )

  const runnersRef = useRef(runners)
  const finishedRef = useRef(false)

  useEffect(() => {
    runnersRef.current = runners
  }, [runners])

  const finishMatch = useCallback(
    (soloWon) => {
      if (finishedRef.current) return
      finishedRef.current = true
      if (soloWon) coinGain()
      else diceLand()

      const caughtCount = runnersRef.current.filter((r) => r.caught).length
      const rows = [
        {
          playerId: solo.id,
          score: soloWon ? 100 : caughtCount * 25,
          teamWin: soloWon,
          detail: soloWon
            ? 'Tagged all runners!'
            : `Tagged ${caughtCount}/${trio.length}`,
        },
        ...trio.map((p) => ({
          playerId: p.id,
          score: soloWon ? 0 : 100,
          teamWin: !soloWon,
          detail: soloWon ? 'Caught!' : 'Survived 10s!',
        })),
      ]
      rows.sort((a, b) => Number(b.teamWin) - Number(a.teamWin))
      onFinish(rows)
    },
    [onFinish, solo, trio],
  )

  const fireSpotlight = useCallback(
    (cellIdx) => {
      if (finishedRef.current) return
      setSpotlightCell(cellIdx)
      setFlashCell(cellIdx)
      setTimeout(() => setFlashCell(-1), 220)

      let taggedAny = false
      const nextRunners = runnersRef.current.map((r) => {
        if (!r.caught && r.cell === cellIdx) {
          taggedAny = true
          return { ...r, caught: true }
        }
        return r
      })

      if (taggedAny) {
        if (humanIsSolo) coinGain()
        else coinLose()
        runnersRef.current = nextRunners
        setRunners(nextRunners)
        if (nextRunners.every((r) => r.caught)) {
          setTimeout(() => finishMatch(true), 320)
        }
      } else {
        diceTick(cellIdx)
      }
    },
    [finishMatch, humanIsSolo],
  )

  const handleTileTap = useCallback(
    (cellIdx) => {
      if (finishedRef.current) return
      if (humanIsSolo) {
        fireSpotlight(cellIdx)
      } else if (humanRunner) {
        // Move human runner to tapped cell if not caught
        setRunners((prev) => {
          const next = prev.map((r) =>
            r.id === humanRunner.id && !r.caught ? { ...r, cell: cellIdx } : r,
          )
          runnersRef.current = next
          return next
        })
        diceTick(cellIdx)
      }
    },
    [fireSpotlight, humanIsSolo, humanRunner],
  )

  // Keyboard 1-9 support
  useEffect(() => {
    function onKeyDown(e) {
      if (e.repeat) return
      const match = /^Digit([1-9])$/.exec(e.code)
      if (match) {
        e.preventDefault()
        handleTileTap(Number(match[1]) - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleTileTap])

  // Countdown timer
  useEffect(() => {
    const start = performance.now()
    const interval = setInterval(() => {
      if (finishedRef.current) return
      const left = Math.max(0, DURATION_MS - (performance.now() - start))
      setTimeMs(left)
      if (left <= 0) {
        finishMatch(false)
      }
    }, 80)
    return () => clearInterval(interval)
  }, [finishMatch])

  // CPU runners hop around every ~780ms
  useEffect(() => {
    const interval = setInterval(() => {
      if (finishedRef.current) return
      setRunners((prev) => {
        const next = prev.map((r) => {
          if (r.caught || r.type === 'human') return r
          return { ...r, cell: pickRandomCell(r.cell) }
        })
        runnersRef.current = next
        return next
      })
    }, 780)
    return () => clearInterval(interval)
  }, [])

  // CPU Solo sweeps spotlight automatically when human is in Trio (or all-CPU)
  useEffect(() => {
    if (humanIsSolo) return undefined
    const sweepMs =
      solo?.difficulty === 'hard'
        ? 720
        : solo?.difficulty === 'easy'
          ? 1250
          : 950
    const interval = setInterval(() => {
      if (finishedRef.current) return
      const alive = runnersRef.current.filter((r) => !r.caught)
      if (alive.length === 0) return
      const aimChance =
        solo?.difficulty === 'hard'
          ? 0.48
          : solo?.difficulty === 'easy'
            ? 0.18
            : 0.32
      const targetCell =
        Math.random() < aimChance
          ? alive[Math.floor(Math.random() * alive.length)].cell
          : Math.floor(Math.random() * 9)
      fireSpotlight(targetCell)
    }, sweepMs)
    return () => clearInterval(interval)
  }, [fireSpotlight, humanIsSolo, solo?.difficulty])

  const aliveCount = runners.filter((r) => !r.caught).length

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-turn-badge">
          {humanIsSolo ? `SOLO: ${solo?.name}` : `TRIO: ${humanRunner?.name || 'Runners'}`}
        </span>
        <span className="mg-variant-badge tabular">
          Alive {aliveCount}/{trio.length}
        </span>
        <span className="charge-timer tabular">
          {(timeMs / 1000).toFixed(1)}s
        </span>
      </div>

      <p className="mg-prompt">
        {humanIsSolo
          ? 'Tap tiles (or 1–9) to sweep the Crimson Spotlight and tag all 3 runners!'
          : 'Tap tiles (or 1–9) to dodge the Crimson Spotlight until 0.0s!'}
      </p>

      <div className="memory-grid" role="group" aria-label="Spotlight Dodge 3x3 arena">
        {Array.from({ length: 9 }, (_, idx) => {
          const here = runners.filter((r) => !r.caught && r.cell === idx)
          const isLit = spotlightCell === idx
          const isFlashing = flashCell === idx
          return (
            <button
              key={idx}
              type="button"
              className={`bevel-tile spotlight-cell ${isLit ? 'is-lit' : ''} ${isFlashing ? 'is-flash' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault()
                handleTileTap(idx)
              }}
            >
              <span className="spotlight-num">{idx + 1}</span>
              <div className="spotlight-runners">
                {here.map((r) => (
                  <span
                    key={r.id}
                    className={`spotlight-pawn ${r.id === humanRunner?.id ? 'is-you' : ''}`}
                    style={{ backgroundColor: r.color }}
                    title={r.name}
                  />
                ))}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
