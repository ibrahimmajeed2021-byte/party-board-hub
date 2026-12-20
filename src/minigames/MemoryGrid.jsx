import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose, diceTick } from '../engine/sound'

const MEMORY_VARIANTS = [
  { id: 'classic', label: 'Classic (4 Tiles)', length: 4, reverse: false },
  { id: 'long', label: 'Long Flash (5 Tiles)', length: 5, reverse: false },
  { id: 'reverse', label: 'Reverse Order!', length: 4, reverse: true },
]

function generatePattern(length) {
  const cells = []
  while (cells.length < length) {
    const pick = Math.floor(Math.random() * 9)
    if (cells[cells.length - 1] !== pick) {
      cells.push(pick)
    }
  }
  return cells
}

function simulateCpuMemory(difficulty, length) {
  if (difficulty === 'easy') {
    const matched = Math.min(length, Math.floor(Math.random() * 3) + 1)
    return { matched, timeMs: 3200 + Math.round(Math.random() * 1400) }
  }
  if (difficulty === 'hard') {
    const matched = Math.random() < 0.78 ? length : Math.max(1, length - 1)
    return { matched, timeMs: 1400 + Math.round(Math.random() * 900) }
  }
  const matched =
    Math.random() < 0.45
      ? length
      : Math.random() < 0.78
        ? Math.max(1, length - 1)
        : Math.max(1, length - 2)
  return { matched, timeMs: 2100 + Math.round(Math.random() * 1200) }
}

export default function MemoryGrid({ players, onFinish }) {
  const [variant] = useState(
    () => MEMORY_VARIANTS[Math.floor(Math.random() * MEMORY_VARIANTS.length)],
  )
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [pattern, setPattern] = useState(() => generatePattern(variant.length))
  const [phase, setPhase] = useState(humans.length > 0 ? 'showing' : 'cpuOnly')
  const [litCell, setLitCell] = useState(null)
  const [entered, setEntered] = useState([])
  const [feedback, setFeedback] = useState('')
  const [scores, setScores] = useState({})

  const inputStartRef = useRef(0)
  const scoresRef = useRef(scores)
  useEffect(() => {
    scoresRef.current = scores
  }, [scores])

  const activeHuman = humans[humanIdx]

  const finalize = useCallback(
    (humanScores) => {
      const ranked = players
        .map((p) => {
          const entry =
            p.type === 'human'
              ? humanScores[p.id] || { matched: 0, timeMs: 9999 }
              : simulateCpuMemory(p.difficulty, variant.length)
          return {
            playerId: p.id,
            scoreValue: entry.matched * 10000 - entry.timeMs,
            scoreLabel: `${entry.matched}/${variant.length}`,
          }
        })
        .sort((a, b) => b.scoreValue - a.scoreValue)

      onFinish(ranked)
    },
    [players, variant.length, onFinish],
  )

  useEffect(() => {
    if (phase !== 'cpuOnly') return undefined
    const t = setTimeout(() => finalize({}), 850)
    return () => clearTimeout(t)
  }, [phase, finalize])

  useEffect(() => {
    if (phase !== 'showing') return undefined
    let cancelled = false

    async function playSequence() {
      await new Promise((r) => setTimeout(r, 380))
      for (let i = 0; i < pattern.length; i += 1) {
        if (cancelled) return
        setLitCell(pattern[i])
        diceTick(i)
        await new Promise((r) => setTimeout(r, 460))
        if (cancelled) return
        setLitCell(null)
        await new Promise((r) => setTimeout(r, 180))
      }
      if (!cancelled) {
        inputStartRef.current = performance.now()
        setPhase('input')
      }
    }

    playSequence()
    return () => {
      cancelled = true
    }
  }, [phase, pattern])

  const finishHumanTurn = useCallback(
    (matched, message) => {
      if (!activeHuman) return
      const timeMs = Math.round(performance.now() - inputStartRef.current)
      const nextScores = {
        ...scoresRef.current,
        [activeHuman.id]: { matched, timeMs },
      }
      setScores(nextScores)
      setFeedback(message)
      setPhase('feedback')

      setTimeout(() => {
        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setPattern(generatePattern(variant.length))
          setEntered([])
          setFeedback('')
          setPhase('showing')
        } else {
          finalize(nextScores)
        }
      }, 850)
    },
    [activeHuman, humanIdx, humans.length, variant.length, finalize],
  )

  const handleCellTap = useCallback(
    (cellIdx) => {
      if (phase !== 'input') return
      const step = entered.length
      const expectedSeq = variant.reverse ? [...pattern].reverse() : pattern
      const expected = expectedSeq[step]

      if (cellIdx !== expected) {
        coinLose()
        finishHumanTurn(step, `Matched ${step}/${variant.length}`)
        return
      }

      diceTick(step + 2)
      const nextEntered = [...entered, cellIdx]
      setEntered(nextEntered)
      setLitCell(cellIdx)
      setTimeout(() => setLitCell(null), 190)

      if (nextEntered.length === pattern.length) {
        coinGain()
        finishHumanTurn(variant.length, `Perfect ${variant.length}/${variant.length}!`)
      }
    },
    [phase, entered, pattern, variant.reverse, variant.length, finishHumanTurn],
  )

  useEffect(() => {
    function onKeyDown(e) {
      if (phase !== 'input') return
      const num = Number(e.key)
      if (num >= 1 && num <= 9) {
        handleCellTap(num - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, handleCellTap])

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">CPUs are repeating the memory grid...</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      {activeHuman && (
        <div className="mg-turn-banner">
          <span
            className="player-dot"
            style={{ backgroundColor: activeHuman.color }}
          />
          <span>{activeHuman.name}</span>
          <span className="mg-step-pill tabular">
            {phase === 'showing'
              ? 'Watch...'
              : phase === 'input'
                ? `${entered.length}/${variant.length}`
                : feedback}
          </span>
        </div>
      )}

      <span className="mg-variant-badge">{variant.label}</span>

      <div className="memory-grid" role="group" aria-label="Memory 3 by 3 grid">
        {Array.from({ length: 9 }, (_, idx) => (
          <button
            key={idx}
            type="button"
            className={`bevel-tile memory-flip-tile ${litCell === idx ? 'is-lit' : ''}`}
            disabled={phase !== 'input'}
            onPointerDown={(e) => {
              e.preventDefault()
              handleCellTap(idx)
            }}
          >
            <span className="memory-cell-num">{idx + 1}</span>
          </button>
        ))}
      </div>

      <p className="mg-hint">
        {phase === 'showing'
          ? `Watch the ${variant.length}-tile flip sequence...`
          : phase === 'input'
            ? variant.reverse
              ? 'Repeat in REVERSE order (back-to-front)!'
              : 'Repeat the sequence (tap tiles or press keys 1–9).'
            : feedback}
      </p>
    </div>
  )
}
