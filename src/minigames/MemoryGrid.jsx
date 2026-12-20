import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose, diceTick } from '../engine/sound'

const PATTERN_LENGTH = 4

function generatePattern() {
  const cells = []
  while (cells.length < PATTERN_LENGTH) {
    const pick = Math.floor(Math.random() * 9)
    if (cells[cells.length - 1] !== pick) {
      cells.push(pick)
    }
  }
  return cells
}

function simulateCpuMemory(difficulty) {
  if (difficulty === 'easy') {
    const matched = Math.floor(Math.random() * 3) + 1
    return { matched, timeMs: 3200 + Math.round(Math.random() * 1400) }
  }
  if (difficulty === 'hard') {
    const matched = Math.random() < 0.8 ? 4 : 3
    return { matched, timeMs: 1400 + Math.round(Math.random() * 900) }
  }
  const matched = Math.random() < 0.45 ? 4 : Math.random() < 0.75 ? 3 : 2
  return { matched, timeMs: 2100 + Math.round(Math.random() * 1200) }
}

export default function MemoryGrid({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [pattern, setPattern] = useState(() => generatePattern())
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
              : simulateCpuMemory(p.difficulty)
          return {
            playerId: p.id,
            scoreValue: entry.matched * 10000 - entry.timeMs,
            scoreLabel: `${entry.matched}/${PATTERN_LENGTH}`,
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
          setPattern(generatePattern())
          setEntered([])
          setFeedback('')
          setPhase('showing')
        } else {
          finalize(nextScores)
        }
      }, 850)
    },
    [activeHuman, humanIdx, humans.length, finalize],
  )

  const handleCellTap = useCallback(
    (cellIdx) => {
      if (phase !== 'input') return
      const step = entered.length
      const expected = pattern[step]

      if (cellIdx !== expected) {
        coinLose()
        finishHumanTurn(step, `Matched ${step}/${PATTERN_LENGTH}`)
        return
      }

      diceTick(step + 2)
      const nextEntered = [...entered, cellIdx]
      setEntered(nextEntered)
      setLitCell(cellIdx)
      setTimeout(() => setLitCell(null), 190)

      if (nextEntered.length === pattern.length) {
        coinGain()
        finishHumanTurn(PATTERN_LENGTH, `Perfect ${PATTERN_LENGTH}/${PATTERN_LENGTH}!`)
      }
    },
    [phase, entered, pattern, finishHumanTurn],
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
                ? `${entered.length}/${PATTERN_LENGTH}`
                : feedback}
          </span>
        </div>
      )}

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
          ? 'Watch the 4-tile flip sequence...'
          : phase === 'input'
            ? 'Repeat the sequence (tap tiles or press keys 1–9).'
            : feedback}
      </p>
    </div>
  )
}
