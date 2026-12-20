import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'

const TOTAL_QUESTIONS = 5

function makeQuestion(variant) {
  const opPick = Math.floor(Math.random() * 3)
  let a = 0
  let b = 0
  let answer = 0
  let label = ''

  if (variant === 'missing') {
    if (opPick === 0) {
      a = 4 + Math.floor(Math.random() * 14)
      b = 3 + Math.floor(Math.random() * 14)
      answer = b
      label = `${a} + ? = ${a + b}`
    } else if (opPick === 1) {
      b = 3 + Math.floor(Math.random() * 12)
      const diff = 4 + Math.floor(Math.random() * 14)
      answer = b + diff
      label = `? − ${b} = ${diff}`
    } else {
      a = 2 + Math.floor(Math.random() * 7)
      b = 2 + Math.floor(Math.random() * 8)
      answer = b
      label = `${a} × ? = ${a * b}`
    }
  } else if (opPick === 0) {
    a = 4 + Math.floor(Math.random() * 16)
    b = 3 + Math.floor(Math.random() * 14)
    answer = a + b
    label = `${a} + ${b} = ?`
  } else if (opPick === 1) {
    a = 10 + Math.floor(Math.random() * 18)
    b = 2 + Math.floor(Math.random() * (a - 2))
    answer = a - b
    label = `${a} − ${b} = ?`
  } else {
    a = 2 + Math.floor(Math.random() * 8)
    b = 2 + Math.floor(Math.random() * 8)
    answer = a * b
    label = `${a} × ${b} = ?`
  }

  const wrongSet = new Set([answer])
  while (wrongSet.size < 3) {
    const offset = (Math.floor(Math.random() * 7) - 3) || 2
    const candidate = Math.max(0, answer + offset)
    wrongSet.add(candidate)
  }

  const choices = [...wrongSet].sort(() => Math.random() - 0.5)
  return { label, answer, choices }
}

function makeQuestionSet(variant) {
  return Array.from({ length: TOTAL_QUESTIONS }, () => makeQuestion(variant))
}

function simulateCpuMath(difficulty) {
  if (difficulty === 'easy') {
    const correct = 2 + Math.floor(Math.random() * 3) // 2..4
    return { correct, ms: 9500 + Math.round(Math.random() * 4500) }
  }
  if (difficulty === 'hard') {
    const correct = Math.random() < 0.72 ? 5 : 4
    return { correct, ms: 4200 + Math.round(Math.random() * 2600) }
  }
  const correct = 3 + Math.floor(Math.random() * 3) // 3..5
  return { correct, ms: 6500 + Math.round(Math.random() * 3800) }
}

export default function QuickMath({ players, onFinish }) {
  const humans = useMemo(
    () => players.filter((p) => p.type === 'human'),
    [players],
  )
  const [variant] = useState(() =>
    Math.random() < 0.5 ? 'standard' : 'missing',
  )
  const [humanIdx, setHumanIdx] = useState(0)
  const [phase, setPhase] = useState(
    humans.length === 0 ? 'cpuOnly' : humans.length === 1 ? 'running' : 'ready',
  )
  const [questions, setQuestions] = useState(() => makeQuestionSet(variant))
  const [qIdx, setQIdx] = useState(0)
  const [correctCount, setCorrectCount] = useState(0)
  const [scoresMap, setScoresMap] = useState({})
  const cpus = useMemo(() => players.filter((p) => p.type === 'cpu'), [players])
  const [cpuStep, setCpuStep] = useState(() =>
    Object.fromEntries(
      players.filter((p) => p.type === 'cpu').map((p) => [p.id, 0]),
    ),
  )

  useEffect(() => {
    if (phase !== 'running' || humanIdx !== 0 || cpus.length === 0) return undefined
    const timers = cpus.map((cpu) => {
      const pace =
        cpu.difficulty === 'hard' ? 1100 : cpu.difficulty === 'easy' ? 2100 : 1550
      return setInterval(() => {
        setCpuStep((prev) => {
          const cur = prev[cpu.id] || 0
          if (cur >= TOTAL_QUESTIONS) return prev
          return { ...prev, [cpu.id]: cur + 1 }
        })
      }, pace)
    })
    return () => timers.forEach((id) => clearInterval(id))
  }, [phase, humanIdx, cpus])

  const startRef = useRef(0)
  const scoresMapRef = useRef(scoresMap)
  useEffect(() => {
    scoresMapRef.current = scoresMap
  }, [scoresMap])

  useEffect(() => {
    if (phase === 'running' && qIdx === 0) {
      startRef.current = performance.now()
    }
  }, [phase, qIdx])

  const activeHuman = humans[humanIdx]

  const finalize = useCallback(
    (finalHumans) => {
      const ranked = players
        .map((p) => {
          const entry =
            p.type === 'human'
              ? finalHumans[p.id] || { correct: 0, ms: 15000 }
              : simulateCpuMath(p.difficulty)
          return {
            playerId: p.id,
            scoreValue: entry.correct * 30000 - entry.ms,
            scoreLabel: `${entry.correct}/${TOTAL_QUESTIONS} · ${(entry.ms / 1000).toFixed(1)}s`,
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

  const currentQ = questions[qIdx]

  const handleAnswer = useCallback(
    (choice) => {
      if (phase !== 'running' || !currentQ || !activeHuman) return
      const isRight = choice === currentQ.answer
      if (isRight) coinGain()
      else coinLose()

      const nextCorrect = correctCount + (isRight ? 1 : 0)
      setCorrectCount(nextCorrect)

      if (qIdx + 1 < TOTAL_QUESTIONS) {
        setQIdx((i) => i + 1)
      } else {
        const elapsedMs = Math.max(
          500,
          Math.round(performance.now() - startRef.current),
        )
        const nextMap = {
          ...scoresMapRef.current,
          [activeHuman.id]: { correct: nextCorrect, ms: elapsedMs },
        }
        setScoresMap(nextMap)

        if (humanIdx + 1 < humans.length) {
          setHumanIdx((i) => i + 1)
          setQuestions(makeQuestionSet(variant))
          setQIdx(0)
          setCorrectCount(0)
          setPhase('ready')
        } else {
          setPhase('done')
          setTimeout(() => finalize(nextMap), 320)
        }
      }
    },
    [phase, currentQ, activeHuman, correctCount, qIdx, humanIdx, humans.length, variant, finalize],
  )

  useEffect(() => {
    function onKeyDown(e) {
      if (phase !== 'running' || !currentQ) return
      const idx = Number(e.key) - 1
      if (idx >= 0 && idx < currentQ.choices.length) {
        handleAnswer(currentQ.choices[idx])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, currentQ, handleAnswer])

  if (phase === 'cpuOnly') {
    return (
      <div className="mg-stage">
        <p className="mg-instruction">Simulating CPU math scores...</p>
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
            Q {Math.min(qIdx + 1, TOTAL_QUESTIONS)}/{TOTAL_QUESTIONS}
          </span>
        </div>
      )}

      {phase === 'ready' ? (
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => {
            setQIdx(0)
            setCorrectCount(0)
            setPhase('running')
          }}
        >
          Start {activeHuman?.name}&apos;s Quiz
        </button>
      ) : (
        currentQ && (
          <div className="quick-math-box">
            <span className="mg-variant-badge">
              {variant === 'missing' ? 'Missing Number' : 'Standard Sprint'}
            </span>
            <div className="quick-math-expr tabular">{currentQ.label}</div>
            <div className="quick-math-choices">
              {currentQ.choices.map((val, idx) => (
                <button
                  key={`${qIdx}-${val}`}
                  type="button"
                  className="btn btn-secondary quick-math-btn tabular"
                  disabled={phase !== 'running'}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    handleAnswer(val)
                  }}
                >
                  <span className="quick-math-key">{idx + 1}</span>
                  <span>{val}</span>
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {cpus.length > 0 && (
        <div className="cpu-live-strip" aria-label="Live CPU progress">
          {cpus.map((cpu) => (
            <div key={cpu.id} className="cpu-live-pill">
              <span
                className="player-dot"
                style={{ backgroundColor: cpu.color }}
              />
              <span>{cpu.name}</span>
              <strong className="tabular">
                Q{cpuStep[cpu.id] || 0}/{TOTAL_QUESTIONS}
              </strong>
            </div>
          ))}
        </div>
      )}

      <p className="mg-hint">Answer 5 fast! Tap a choice or press 1, 2, or 3.</p>
    </div>
  )
}
