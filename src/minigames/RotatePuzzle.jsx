import { useCallback, useEffect, useRef, useState } from 'react'
import { coinGain, diceTick, ladderClimb } from '../engine/sound'
import './IslandGames.css'

const TILE_ACCENTS = [
  '#38BDF8',
  '#FACC15',
  '#34D399',
  '#FB7185',
  '#A78BFA',
  '#FB923C',
  '#2DD4BF',
  '#F472B6',
  '#60A5FA',
]

function createScrambledTiles() {
  // Each tile has 0..3 quarter-turns (0 = aligned). Guarantee at least 6 scrambled tiles.
  const turns = Array.from({ length: 9 }, () => 1 + Math.floor(Math.random() * 3))
  turns[Math.floor(Math.random() * 9)] = 0
  return turns
}

function simulateCpuScore(difficulty, isBlitz) {
  const base =
    { easy: 420, normal: 680, hard: 890, master: 1050 }[difficulty] ?? 680
  const jitter = Math.round((Math.random() - 0.5) * 220)
  return Math.max(180, Math.round((base + jitter) * (isBlitz ? 1.15 : 1)))
}

function TileGlyph({ index, aligned }) {
  const color = aligned ? '#34D399' : TILE_ACCENTS[index % TILE_ACCENTS.length]
  return (
    <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="24"
        fill="none"
        stroke={color}
        strokeWidth="5"
        strokeDasharray="110 42"
      />
      <path
        d="M32 10 L42 26 H36 V48 H28 V26 H22 Z"
        fill={color}
        stroke="#0F172A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="14" r="3" fill="#FFFFFF" />
    </svg>
  )
}

function RotateRun({ player, variantId, pass, onDone }) {
  const isBlitz = variantId === 'blitz'
  const isMirror = variantId === 'mirror'
  const durationMs = isBlitz ? 15000 : 22000

  const [ready, setReady] = useState(!pass)
  const [tiles, setTiles] = useState(() => createScrambledTiles())
  const [moves, setMoves] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [timeLeftMs, setTimeLeftMs] = useState(durationMs)
  const finishedRef = useRef(false)
  const doneRef = useRef(onDone)
  useEffect(() => {
    doneRef.current = onDone
  }, [onDone])

  const alignedCount = tiles.filter((t) => t % 4 === 0).length

  const finalize = useCallback(
    (finalAligned, finalMoves, finalBestCombo, remMs) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const solvedBonus = finalAligned === 9 ? 350 : 0
      const timeBonus = Math.round((remMs / 1000) * (isBlitz ? 24 : 16))
      const efficiency = Math.max(0, 120 - finalMoves * 3)
      const score = Math.round(
        finalAligned * 70 + solvedBonus + timeBonus + finalBestCombo * 25 + efficiency,
      )
      doneRef.current(score)
    },
    [isBlitz],
  )

  // Countdown timer
  useEffect(() => {
    if (!ready || finishedRef.current) return undefined
    const start = performance.now()
    const id = setInterval(() => {
      const rem = Math.max(0, durationMs - (performance.now() - start))
      setTimeLeftMs(rem)
      if (rem <= 0) {
        clearInterval(id)
        finalize(alignedCount, moves, bestCombo, 0)
      }
    }, 80)
    return () => clearInterval(id)
  }, [ready, durationMs, alignedCount, moves, bestCombo, finalize])

  const tapTile = useCallback(
    (idx) => {
      if (!ready || finishedRef.current) return
      const step = isMirror ? 3 : 1 // +90° CW or -90° CCW
      setTiles((prev) => {
        const next = [...prev]
        const wasAligned = next[idx] % 4 === 0
        next[idx] = (next[idx] + step) % 4
        const nowAligned = next[idx] % 4 === 0
        const nextMoves = moves + 1
        setMoves(nextMoves)

        if (nowAligned && !wasAligned) {
          coinGain()
          const nextCombo = combo + 1
          setCombo(nextCombo)
          const nextBest = Math.max(bestCombo, nextCombo)
          setBestCombo(nextBest)

          const nextAlignedTotal = next.filter((t) => t % 4 === 0).length
          if (nextAlignedTotal === 9) {
            ladderClimb()
            setTimeout(() => {
              finalize(9, nextMoves, nextBest, timeLeftMs)
            }, 260)
          }
        } else {
          diceTick(nextMoves)
          if (wasAligned) setCombo(0)
        }
        return next
      })
    },
    [ready, isMirror, moves, combo, bestCombo, timeLeftMs, finalize],
  )

  // Keyboard 1–9 support
  useEffect(() => {
    if (!ready) return undefined
    function onKey(e) {
      if (e.repeat) return
      const n = Number(e.key)
      if (n >= 1 && n <= 9) tapTile(n - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready, tapTile])

  if (!ready) {
    return (
      <button
        type="button"
        className="btn btn-primary btn-full"
        onClick={() => setReady(true)}
      >
        Pass to {player.name} · Start Rotate Puzzle
      </button>
    )
  }

  return (
    <div className="rp-shell">
      <div className="rp-hud tabular">
        <span>{player.name}</span>
        <span className="rp-badge">
          Aligned {alignedCount}/9
        </span>
        {combo >= 2 && (
          <span className="rp-badge rp-badge--combo">Combo ×{combo}</span>
        )}
        <span>{(timeLeftMs / 1000).toFixed(1)}s</span>
      </div>

      <div className="rp-grid" role="group" aria-label="Rotate Puzzle 3x3 grid">
        {tiles.map((turns, idx) => {
          const isAligned = turns % 4 === 0
          return (
            <button
              key={idx}
              type="button"
              className={`rp-tile ${isAligned ? 'is-aligned' : ''}`}
              aria-label={`Tile ${idx + 1}${isAligned ? ', aligned' : ''}`}
              onPointerDown={(e) => {
                e.preventDefault()
                tapTile(idx)
              }}
            >
              <span className="rp-tile-key">{idx + 1}</span>
              <span
                className="rp-tile-inner"
                style={{ transform: `rotate(${turns * 90}deg)` }}
              >
                <TileGlyph index={idx} aligned={isAligned} />
              </span>
            </button>
          )
        })}
      </div>

      <div className="rp-hud tabular">
        <span>Moves: {moves}</span>
        <span>
          {isMirror
            ? 'Mirror: taps spin counter-clockwise!'
            : 'Point every arrow UP (keys 1–9 or tap)'}
        </span>
      </div>
    </div>
  )
}

export default function RotatePuzzle({ players, variant, onFinish }) {
  const variantId = variant?.id || 'classic'
  const isBlitz = variantId === 'blitz'
  const humans = players.filter((p) => p.type === 'human')
  const [rows, setRows] = useState([])

  // All-CPU auto-resolve
  useEffect(() => {
    if (humans.length > 0) return undefined
    const t = setTimeout(() => {
      const results = players
        .map((p) => {
          const score = simulateCpuScore(p.difficulty, isBlitz)
          return { playerId: p.id, score, scoreLabel: `${score} pts` }
        })
        .sort((a, b) => b.score - a.score)
      onFinish(results)
    }, 650)
    return () => clearTimeout(t)
  }, [humans.length, isBlitz, onFinish, players])

  const currentHuman = humans[rows.length]
  if (!currentHuman) {
    return <p className="modal-desc">Resolving CPU Rotate Puzzle scores…</p>
  }

  function handleHumanDone(score) {
    const nextRows = [
      ...rows,
      { playerId: currentHuman.id, score, scoreLabel: `${score} pts` },
    ]
    if (nextRows.length < humans.length) {
      setRows(nextRows)
      return
    }
    const cpuRows = players
      .filter((p) => p.type === 'cpu')
      .map((p) => {
        const s = simulateCpuScore(p.difficulty, isBlitz)
        return { playerId: p.id, score: s, scoreLabel: `${s} pts` }
      })
    const final = [...nextRows, ...cpuRows].sort((a, b) => b.score - a.score)
    onFinish(final)
  }

  return (
    <RotateRun
      key={currentHuman.id}
      player={currentHuman}
      variantId={variantId}
      pass={rows.length > 0}
      onDone={handleHumanDone}
    />
  )
}
