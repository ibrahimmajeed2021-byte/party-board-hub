import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'

const TOTAL_ROUNDS = 5

const INK_COLORS = [
  { id: 'gold', label: 'GOLD', hex: '#F5B82E' },
  { id: 'cyan', label: 'CYAN', hex: '#38BDF8' },
  { id: 'coral', label: 'CORAL', hex: '#F26457' },
  { id: 'mint', label: 'MINT', hex: '#3ECF8E' },
]

function generateQuestions() {
  return Array.from({ length: TOTAL_ROUNDS }, () => {
    const ink = INK_COLORS[Math.floor(Math.random() * INK_COLORS.length)]
    // 80% Stroop mismatch so the word differs from ink color
    let word = INK_COLORS[Math.floor(Math.random() * INK_COLORS.length)]
    if (Math.random() < 0.85 && word.id === ink.id) {
      const others = INK_COLORS.filter((c) => c.id !== ink.id)
      word = others[Math.floor(Math.random() * others.length)]
    }
    return { wordLabel: word.label, inkId: ink.id, inkHex: ink.hex }
  })
}

function simulateCpuResult(difficulty) {
  if (difficulty === 'hard') {
    const correct = Math.random() < 0.72 ? 5 : 4
    const ms = 3600 + Math.random() * 1900
    return { correct, ms, score: correct * 1000 - Math.round(ms / 12) }
  }
  if (difficulty === 'easy') {
    const correct = 2 + Math.floor(Math.random() * 3)
    const ms = 6400 + Math.random() * 3400
    return { correct, ms, score: correct * 1000 - Math.round(ms / 12) }
  }
  const correct = 3 + Math.floor(Math.random() * 3)
  const ms = 4700 + Math.random() * 2600
  return { correct, ms, score: correct * 1000 - Math.round(ms / 12) }
}

export default function ColorMatch({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])

  const [questions] = useState(() => generateQuestions())
  const [humanIdx, setHumanIdx] = useState(0)
  const [qIdx, setQIdx] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [feedback, setFeedback] = useState(null) // 'ok' | 'bad' | null
  const [liveCpuProgress, setLiveCpuProgress] = useState(() =>
    Object.fromEntries(cpus.map((c) => [c.id, 0])),
  )

  const startMsRef = useRef(0)
  const humanResultsRef = useRef({})
  const finishedRef = useRef(false)

  useEffect(() => {
    startMsRef.current = performance.now()
  }, [humanIdx])

  // Live CPU progress ticker
  useEffect(() => {
    if (cpus.length === 0) return undefined
    const interval = setInterval(() => {
      setLiveCpuProgress((prev) => {
        const next = { ...prev }
        for (const c of cpus) {
          const cur = next[c.id] || 0
          if (cur < TOTAL_ROUNDS) {
            const p = c.difficulty === 'hard' ? 0.45 : c.difficulty === 'easy' ? 0.22 : 0.34
            if (Math.random() < p) next[c.id] = cur + 1
          }
        }
        return next
      })
    }, 650)
    return () => clearInterval(interval)
  }, [cpus])

  const finalizeGame = useCallback(
    (humanMap) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const rows = players.map((p) => {
        if (p.type === 'human' && humanMap[p.id]) {
          const r = humanMap[p.id]
          return {
            playerId: p.id,
            score: r.score,
            detail: `${r.correct}/${TOTAL_ROUNDS} · ${(r.ms / 1000).toFixed(1)}s`,
          }
        }
        const sim = simulateCpuResult(p.difficulty)
        return {
          playerId: p.id,
          score: sim.score,
          detail: `${sim.correct}/${TOTAL_ROUNDS} · ${(sim.ms / 1000).toFixed(1)}s`,
        }
      })
      rows.sort((a, b) => b.score - a.score)
      onFinish(rows)
    },
    [onFinish, players],
  )

  // All-CPU auto-finish
  useEffect(() => {
    if (humans.length > 0) return undefined
    const t = setTimeout(() => finalizeGame({}), 1300)
    return () => clearTimeout(t)
  }, [humans.length, finalizeGame])

  const activeHuman = humans[humanIdx]
  const currentQ = questions[qIdx]

  const handlePickColor = useCallback(
    (colorId) => {
      if (!activeHuman || !currentQ || finishedRef.current) return
      const isRight = colorId === currentQ.inkId
      const nextCorrect = correctCount + (isRight ? 1 : 0)
      if (isRight) {
        coinGain()
        setFeedback('ok')
      } else {
        coinLose()
        setFeedback('bad')
      }
      setTimeout(() => setFeedback(null), 220)

      if (qIdx + 1 >= TOTAL_ROUNDS) {
        const elapsedMs = Math.max(400, performance.now() - startMsRef.current)
        const score = nextCorrect * 1000 - Math.round(elapsedMs / 12)
        const nextMap = {
          ...humanResultsRef.current,
          [activeHuman.id]: { correct: nextCorrect, ms: elapsedMs, score },
        }
        humanResultsRef.current = nextMap

        if (humanIdx + 1 < humans.length) {
          setHumanIdx(humanIdx + 1)
          setQIdx(0)
          setCorrectCount(0)
        } else {
          finalizeGame(nextMap)
        }
      } else {
        setCorrectCount(nextCorrect)
        setQIdx(qIdx + 1)
      }
    },
    [activeHuman, correctCount, currentQ, finalizeGame, humanIdx, humans.length, qIdx],
  )

  useEffect(() => {
    if (!activeHuman) return undefined
    function onKeyDown(e) {
      if (e.repeat) return
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)
      if (idx !== -1) {
        e.preventDefault()
        handlePickColor(INK_COLORS[idx].id)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeHuman, handlePickColor])

  if (!activeHuman) {
    return (
      <div className="mg-stage">
        <p className="mg-prompt">CPUs are matching ink colours…</p>
      </div>
    )
  }

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-turn-badge">
          <span
            className="player-dot"
            style={{ backgroundColor: activeHuman.color }}
          />
          {activeHuman.name}
        </span>
        <span className="mg-variant-badge tabular">
          {qIdx + 1} / {TOTAL_ROUNDS} · {correctCount} Right
        </span>
      </div>

      <p className="mg-prompt">
        Tap the <strong>INK COLOUR</strong> — ignore the word!
      </p>

      <div
        className={`stroop-display ${feedback === 'ok' ? 'is-ok' : feedback === 'bad' ? 'is-bad' : ''}`}
      >
        <span className="stroop-word" style={{ color: currentQ.inkHex }}>
          {currentQ.wordLabel}
        </span>
      </div>

      <div className="stroop-grid">
        {INK_COLORS.map((c, idx) => (
          <button
            key={c.id}
            type="button"
            className="bevel-tile stroop-btn"
            style={{ '--swatch': c.hex }}
            onPointerDown={(e) => {
              e.preventDefault()
              handlePickColor(c.id)
            }}
          >
            <span className="stroop-dot" style={{ backgroundColor: c.hex }} />
            <span>{c.label}</span>
            <em className="stroop-key">{idx + 1}</em>
          </button>
        ))}
      </div>

      {cpus.length > 0 && (
        <div className="mg-cpu-ticker">
          {cpus.map((c) => (
            <span key={c.id} className="mg-cpu-chip tabular">
              <span className="player-dot" style={{ backgroundColor: c.color }} />
              {c.name}: {liveCpuProgress[c.id] || 0}/{TOTAL_ROUNDS}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
