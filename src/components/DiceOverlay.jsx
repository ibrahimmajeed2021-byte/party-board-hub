import { useCallback, useEffect, useRef, useState } from 'react'
import { diceLand, diceTick } from '../engine/sound'
import { CurseIcon } from './Icons'

const PIP_MAP = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

const FACE_ROTATIONS = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
}

const FACES = [
  { num: 1, cls: 'cube-face--front' },
  { num: 6, cls: 'cube-face--back' },
  { num: 2, cls: 'cube-face--right' },
  { num: 5, cls: 'cube-face--left' },
  { num: 3, cls: 'cube-face--top' },
  { num: 4, cls: 'cube-face--bottom' },
]

function rollFairDie(maxDie) {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const buf = new Uint32Array(1)
    window.crypto.getRandomValues(buf)
    return (buf[0] % maxDie) + 1
  }
  return Math.floor(Math.random() * maxDie) + 1
}

function DieCube({
  value,
  dieState,
  cursed,
  isFocused,
  isMulti,
  isQuickCustom,
}) {
  const target = FACE_ROTATIONS[value] || FACE_ROTATIONS[1]
  const spins = isQuickCustom ? 360 : isMulti ? 720 : 1080
  const duration = isQuickCustom ? '0.45s' : isMulti ? '0.92s' : '1.18s'

  const cubeStyle =
    dieState === 'hitting' || dieState === 'locked'
      ? {
          transform: `rotateX(${spins + target.x}deg) rotateY(${spins + target.y}deg)`,
          transitionDuration: duration,
        }
      : undefined

  return (
    <div
      className={[
        'dice-cube-slot',
        dieState === 'hitting' ? 'is-punching' : '',
        dieState === 'locked' ? 'is-landed' : '',
        dieState === 'pending' ? 'is-pending-die' : '',
        isMulti && dieState === 'locked' && !isFocused ? 'is-completed-die' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="dice-cube-scene">
        <div
          className={[
            'dice-cube',
            dieState === 'waiting' ? 'dice-cube--idle' : '',
            dieState === 'pending' ? 'dice-cube--pending' : '',
            dieState === 'hitting' || dieState === 'locked'
              ? 'dice-cube--spun'
              : '',
            cursed ? 'dice-cube--cursed' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={cubeStyle}
        >
          {FACES.map((face) => {
            const pips = PIP_MAP[face.num]
            return (
              <div
                key={face.num}
                className={`cube-face ${face.cls} ${cursed ? 'cube-face--cursed' : ''}`}
              >
                <div className="pip-grid">
                  {Array.from({ length: 9 }, (_, idx) => (
                    <span
                      key={idx}
                      className={`pip-dot ${pips.includes(idx) ? 'is-on' : ''}`}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {dieState === 'locked' && <span className="dice-burst" aria-hidden="true" />}
    </div>
  )
}

export default function DiceOverlay({ session, onComplete }) {
  const {
    player,
    diceCount = 1,
    maxDie = 6,
    cursed = false,
    exactRoll = null,
  } = session || {}

  const isMulti = diceCount > 1 && !exactRoll

  const [activeIdx, setActiveIdx] = useState(0)
  const [dieStates, setDieStates] = useState(() =>
    Array.from({ length: diceCount }, (_, idx) =>
      exactRoll ? 'hitting' : idx === 0 ? 'waiting' : 'pending',
    ),
  )
  const [rolledValues, setRolledValues] = useState(() =>
    exactRoll ? [exactRoll] : Array.from({ length: diceCount }, () => null),
  )
  const [allDone, setAllDone] = useState(false)

  const hittingIdxRef = useRef(-1)
  const rolledRef = useRef(rolledValues)
  const timersRef = useRef([])

  useEffect(() => {
    rolledRef.current = rolledValues
  }, [rolledValues])

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const rollDieAt = useCallback(
    (idx, forcedVal = null, isQuickCustom = false) => {
      if (hittingIdxRef.current === idx) return
      hittingIdxRef.current = idx

      const val = forcedVal ?? rollFairDie(maxDie)
      const nextValues = [...rolledRef.current]
      nextValues[idx] = val
      rolledRef.current = nextValues
      setRolledValues(nextValues)

      setDieStates((prev) =>
        prev.map((st, i) => (i === idx ? 'hitting' : st)),
      )

      const tickTimes = isQuickCustom
        ? [0, 90, 210]
        : isMulti
          ? [0, 65, 145, 240, 360, 515, 700]
          : [0, 65, 140, 225, 330, 460, 620, 810, 1020]

      tickTimes.forEach((ms, step) => {
        const t = setTimeout(() => diceTick(step), ms)
        timersRef.current.push(t)
      })

      const landMs = isQuickCustom ? 440 : isMulti ? 920 : 1180
      const landTimer = setTimeout(() => {
        diceLand()
        setDieStates((prev) =>
          prev.map((st, i) => (i === idx ? 'locked' : st)),
        )

        if (idx + 1 < diceCount) {
          // Slide focus to next die after a brief beat
          const nextTimer = setTimeout(() => {
            setActiveIdx(idx + 1)
            setDieStates((prev) =>
              prev.map((st, i) => (i === idx + 1 ? 'waiting' : st)),
            )
          }, 320)
          timersRef.current.push(nextTimer)
        } else {
          setAllDone(true)
          const holdMs = isQuickCustom ? 950 : isMulti ? 1400 : 1600
          const dismissTimer = setTimeout(() => {
            onComplete(nextValues)
          }, holdMs)
          timersRef.current.push(dismissTimer)
        }
      }, landMs)
      timersRef.current.push(landTimer)
    },
    [maxDie, isMulti, diceCount, onComplete],
  )

  const handleHitCurrent = useCallback(() => {
    if (allDone) return
    if (dieStates[activeIdx] !== 'waiting') return
    rollDieAt(activeIdx, null, false)
  }, [allDone, dieStates, activeIdx, rollDieAt])

  // Custom Dice immediate quick reveal
  useEffect(() => {
    if (!exactRoll) return undefined
    const t = setTimeout(() => {
      rollDieAt(0, exactRoll, true)
    }, 30)
    timersRef.current.push(t)
    return undefined
  }, [exactRoll, rollDieAt])

  // CPU auto-hit each die sequentially
  useEffect(() => {
    if (!player || player.type !== 'cpu' || exactRoll || allDone) return undefined
    if (dieStates[activeIdx] !== 'waiting') return undefined
    const delay = activeIdx === 0 ? 540 : 440
    const t = setTimeout(() => handleHitCurrent(), delay)
    timersRef.current.push(t)
    return undefined
  }, [player, exactRoll, allDone, dieStates, activeIdx, handleHitCurrent])

  // Spacebar support for Human on each sequential die
  useEffect(() => {
    if (!player || player.type === 'cpu' || exactRoll || allDone) return undefined
    if (dieStates[activeIdx] !== 'waiting') return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleHitCurrent()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [player, exactRoll, allDone, dieStates, activeIdx, handleHitCurrent])

  if (!session) return null

  const lockedValues = rolledValues.filter(
    (v, i) => dieStates[i] === 'locked' && v !== null,
  )
  const runningSum = lockedValues.reduce((acc, n) => acc + n, 0)
  const isHumanWaiting =
    !allDone && dieStates[activeIdx] === 'waiting' && player.type === 'human'

  return (
    <div
      className="dice-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="3D Dice Roll"
      onPointerDown={(e) => {
        if (isHumanWaiting) {
          e.preventDefault()
          handleHitCurrent()
        }
      }}
    >
      <div className="dice-overlay-inner">
        <div className="dice-overlay-header">
          <span
            className="player-dot"
            style={{ backgroundColor: player.color }}
          />
          <span className="dice-overlay-player">{player.name}</span>
          {cursed && (
            <span className="curse-pill">
              <CurseIcon size={11} /> Cursed 1–3
            </span>
          )}
          {exactRoll && <span className="round-pill">Custom Dice</span>}
          {isMulti && (
            <span className="round-pill tabular">
              Die {Math.min(activeIdx + 1, diceCount)}/{diceCount}
            </span>
          )}
        </div>

        {/* Running subtotal pill during Double/Triple Dice */}
        {isMulti && lockedValues.length > 0 && !allDone && (
          <div className="dice-subtotal-pill tabular">
            {lockedValues.length === 1
              ? `Die 1: ${lockedValues[0]}`
              : `${lockedValues.join(' + ')} = ${runningSum}`}
          </div>
        )}

        <div className={`dice-overlay-stage dice-overlay-stage--${diceCount}`}>
          {rolledValues.map((val, idx) => (
            <DieCube
              key={idx}
              value={val}
              dieState={dieStates[idx]}
              cursed={cursed}
              isFocused={idx === activeIdx && !allDone}
              isMulti={isMulti}
              isQuickCustom={Boolean(exactRoll)}
            />
          ))}
        </div>

        <div className="dice-overlay-footer">
          {!allDone && dieStates[activeIdx] === 'waiting' && (
            <p className="dice-prompt">
              {player.type === 'cpu'
                ? `${player.name} is hitting ${isMulti ? `Die ${activeIdx + 1}/${diceCount}` : 'the block'}...`
                : isMulti
                  ? `Tap or press SPACE to hit Die ${activeIdx + 1}/${diceCount}!`
                  : 'Tap anywhere or press SPACE to hit!'}
            </p>
          )}
          {!allDone && dieStates[activeIdx] === 'hitting' && (
            <p className="dice-prompt dice-prompt--muted">Rolling...</p>
          )}
          {allDone && (
            <div className="dice-result-callout tabular">
              {rolledValues.length > 1
                ? `${rolledValues.join(' + ')} = ${runningSum}`
                : `${runningSum}`}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
