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

function DieCube({ value, phase, cursed, spinDelayMs = 0, isQuickCustom = false }) {
  const target = FACE_ROTATIONS[value] || FACE_ROTATIONS[1]
  const spins = isQuickCustom ? 360 : 1080
  const cubeStyle =
    phase === 'hitting' || phase === 'result'
      ? {
          transform: `rotateX(${spins + target.x}deg) rotateY(${spins + target.y}deg)`,
          transitionDelay: `${spinDelayMs}ms`,
          transitionDuration: isQuickCustom ? '0.45s' : '1.18s',
        }
      : undefined

  return (
    <div
      className={[
        'dice-cube-slot',
        phase === 'hitting' ? 'is-punching' : '',
        phase === 'result' ? 'is-landed' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="dice-cube-scene">
        <div
          className={[
            'dice-cube',
            phase === 'waiting' ? 'dice-cube--idle' : 'dice-cube--spun',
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

      {phase === 'result' && <span className="dice-burst" aria-hidden="true" />}
    </div>
  )
}

export default function DiceOverlay({ session, onComplete }) {
  const { player, diceCount = 1, maxDie = 6, cursed = false, exactRoll = null } =
    session || {}

  const [phase, setPhase] = useState(exactRoll ? 'hitting' : 'waiting') // waiting | hitting | result
  const [finalDice, setFinalDice] = useState(() =>
    exactRoll ? [exactRoll] : Array.from({ length: diceCount }, () => 1),
  )

  const hitTriggeredRef = useRef(Boolean(exactRoll))
  const timersRef = useRef([])

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const runRollSequence = useCallback(
    (rolledValues, isQuickCustom = false) => {
      setFinalDice(rolledValues)
      setPhase('hitting')

      const tickTimes = isQuickCustom
        ? [0, 90, 210]
        : [0, 65, 140, 225, 330, 460, 620, 810, 1020]
      tickTimes.forEach((ms, idx) => {
        const t = setTimeout(() => diceTick(idx), ms)
        timersRef.current.push(t)
      })

      const landBaseMs = isQuickCustom ? 440 : 1180
      rolledValues.forEach((_, idx) => {
        const t = setTimeout(() => diceLand(), landBaseMs + idx * 150)
        timersRef.current.push(t)
      })

      const totalLandMs = landBaseMs + (rolledValues.length - 1) * 150
      const resultTimer = setTimeout(() => {
        setPhase('result')
      }, totalLandMs)
      timersRef.current.push(resultTimer)

      const dismissTimer = setTimeout(
        () => {
          onComplete(rolledValues)
        },
        totalLandMs + (isQuickCustom ? 950 : 1600),
      )
      timersRef.current.push(dismissTimer)
    },
    [onComplete],
  )

  const handleHit = useCallback(() => {
    if (hitTriggeredRef.current) return
    hitTriggeredRef.current = true
    const rolled = Array.from(
      { length: diceCount },
      () => Math.floor(Math.random() * maxDie) + 1,
    )
    runRollSequence(rolled, false)
  }, [diceCount, maxDie, runRollSequence])

  // Custom Dice immediate quick reveal
  useEffect(() => {
    if (!exactRoll) return undefined
    const t = setTimeout(() => {
      runRollSequence([exactRoll], true)
    }, 30)
    timersRef.current.push(t)
    return undefined
  }, [exactRoll, runRollSequence])

  // CPU auto-hit after ~0.58s beat
  useEffect(() => {
    if (!player || player.type !== 'cpu' || exactRoll) return undefined
    const t = setTimeout(() => handleHit(), 580)
    timersRef.current.push(t)
    return undefined
  }, [player, exactRoll, handleHit])

  // Spacebar support for Human
  useEffect(() => {
    if (!player || player.type === 'cpu' || exactRoll) return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleHit()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [player, exactRoll, handleHit])

  if (!session) return null

  const sum = finalDice.reduce((acc, n) => acc + n, 0)
  const isHumanWaiting = phase === 'waiting' && player.type === 'human'

  return (
    <div
      className="dice-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="3D Dice Roll"
      onPointerDown={(e) => {
        if (isHumanWaiting) {
          e.preventDefault()
          handleHit()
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
        </div>

        <div className={`dice-overlay-stage dice-overlay-stage--${finalDice.length}`}>
          {finalDice.map((val, idx) => (
            <DieCube
              key={idx}
              value={val}
              phase={phase}
              cursed={cursed}
              spinDelayMs={idx * 150}
              isQuickCustom={Boolean(exactRoll)}
            />
          ))}
        </div>

        <div className="dice-overlay-footer">
          {phase === 'waiting' && (
            <p className="dice-prompt">
              {player.type === 'cpu'
                ? `${player.name} is hitting the block...`
                : 'Tap anywhere or press SPACE to hit!'}
            </p>
          )}
          {phase === 'hitting' && (
            <p className="dice-prompt dice-prompt--muted">Rolling...</p>
          )}
          {phase === 'result' && (
            <div className="dice-result-callout tabular">
              {finalDice.length > 1
                ? `${finalDice.join(' + ')} = ${sum}`
                : `${sum}`}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
