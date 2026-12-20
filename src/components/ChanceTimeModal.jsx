import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CHANCE_TIME_ACTIONS } from '../config/spaces'
import { diceLand, diceTick, specialSpace } from '../engine/sound'
import { ChanceIcon } from './Icons'

function ChanceCube({ label, locked, active, accentColor, primaryText, secondaryText }) {
  return (
    <div
      className={[
        'chance-cube-col',
        active ? 'is-active' : '',
        locked ? 'is-locked' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="chance-cube-label">{label}</span>
      <div className="chance-cube-scene">
        <div
          className={`chance-cube ${locked ? 'chance-cube--locked' : 'chance-cube--spinning'}`}
        >
          {['front', 'back', 'right', 'left', 'top', 'bottom'].map((side) => (
            <div
              key={side}
              className={`chance-face chance-face--${side}`}
              style={
                locked && accentColor
                  ? { borderColor: accentColor }
                  : undefined
              }
            >
              {accentColor && (
                <span
                  className="chance-face-dot"
                  style={{ backgroundColor: accentColor }}
                />
              )}
              <strong className="chance-face-main">{primaryText}</strong>
              {secondaryText && (
                <span className="chance-face-sub">{secondaryText}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function ChanceTimeModal({ actor, players, onComplete }) {
  const [step, setStep] = useState(0) // 0=left, 1=middle, 2=right, 3=resolved
  const [tick, setTick] = useState(0)
  const [lockedLeft, setLockedLeft] = useState(null)
  const [lockedAction, setLockedAction] = useState(null)
  const [lockedRight, setLockedRight] = useState(null)

  const doneRef = useRef(false)

  useEffect(() => {
    specialSpace()
  }, [])

  // Rapidly cycle unlocked cube values
  useEffect(() => {
    if (step >= 3) return undefined
    const interval = setInterval(() => {
      setTick((t) => t + 1)
    }, 115)
    return () => clearInterval(interval)
  }, [step])

  const rightCandidates = useMemo(() => {
    if (!lockedLeft) return players
    const filtered = players.filter((p) => p.id !== lockedLeft.id)
    return filtered.length > 0 ? filtered : players
  }, [players, lockedLeft])

  const currentLeft = lockedLeft || players[tick % players.length]
  const currentAction =
    lockedAction || CHANCE_TIME_ACTIONS[tick % CHANCE_TIME_ACTIONS.length]
  const currentRight =
    lockedRight || rightCandidates[tick % rightCandidates.length]

  const handleStopNext = useCallback(() => {
    if (step >= 3) return

    if (step === 0) {
      const picked = players[Math.floor(Math.random() * players.length)]
      setLockedLeft(picked)
      diceLand()
      setStep(1)
      return
    }

    if (step === 1) {
      const picked =
        CHANCE_TIME_ACTIONS[
          Math.floor(Math.random() * CHANCE_TIME_ACTIONS.length)
        ]
      setLockedAction(picked)
      diceLand()
      setStep(2)
      return
    }

    if (step === 2) {
      const pool = rightCandidates
      const picked = pool[Math.floor(Math.random() * pool.length)]
      setLockedRight(picked)
      diceLand()
      setStep(3)
    }
  }, [step, players, rightCandidates])

  // Subtle tick SFX while active cube spins
  useEffect(() => {
    if (step >= 3) return
    if (tick > 0 && tick % 2 === 0) {
      diceTick(tick)
    }
  }, [tick, step])

  // CPU auto-stops each cube after ~0.82s
  useEffect(() => {
    if (!actor || actor.type !== 'cpu' || step >= 3) return undefined
    const t = setTimeout(() => {
      handleStopNext()
    }, 820)
    return () => clearTimeout(t)
  }, [actor, step, handleStopNext])

  // Spacebar support for Human
  useEffect(() => {
    if (!actor || actor.type !== 'human' || step >= 3) return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleStopNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [actor, step, handleStopNext])

  // Hold resolved outcome for ~1.4s then apply & close
  useEffect(() => {
    if (step !== 3 || !lockedLeft || !lockedAction || !lockedRight) return undefined
    const t = setTimeout(() => {
      if (doneRef.current) return
      doneRef.current = true
      onComplete({
        leftPlayer: lockedLeft,
        action: lockedAction,
        rightPlayer: lockedRight,
      })
    }, 1450)
    return () => clearTimeout(t)
  }, [step, lockedLeft, lockedAction, lockedRight, onComplete])

  if (!actor) return null

  const isHumanActive = actor.type === 'human' && step < 3

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chance Time"
      onPointerDown={(e) => {
        if (isHumanActive) {
          e.preventDefault()
          handleStopNext()
        }
      }}
    >
      <div className="modal-card modal-card--chance-stage modal-card--animate">
        <div className="modal-header">
          <span className="modal-badge modal-badge--chanceTime">
            <ChanceIcon size={14} />
            <span>CHANCE TIME</span>
          </span>
          <div className="modal-player-tag">
            <span
              className="player-dot"
              style={{ backgroundColor: actor.color }}
            />
            <span>{actor.name}</span>
          </div>
        </div>

        <div className="chance-cubes-row">
          <ChanceCube
            label="Player 1"
            locked={Boolean(lockedLeft)}
            active={step === 0}
            accentColor={currentLeft?.color}
            primaryText={currentLeft?.name || '?'}
          />

          <ChanceCube
            label="Event"
            locked={Boolean(lockedAction)}
            active={step === 1}
            accentColor="#F5B82E"
            primaryText={currentAction?.shortLabel || '?'}
          />

          <ChanceCube
            label="Player 2"
            locked={Boolean(lockedRight)}
            active={step === 2}
            accentColor={currentRight?.color}
            primaryText={currentRight?.name || '?'}
          />
        </div>

        {step < 3 ? (
          <p className="chance-prompt">
            {actor.type === 'cpu'
              ? `${actor.name} is stopping Cube ${step + 1} of 3...`
              : `Tap anywhere or press SPACE to stop Cube ${step + 1} of 3!`}
          </p>
        ) : (
          <div className="chance-resolved-bar">
            <strong style={{ color: lockedLeft?.color }}>
              {lockedLeft?.name}
            </strong>
            <span>→</span>
            <strong className="chance-resolved-action">
              {lockedAction?.label}
            </strong>
            <span>→</span>
            <strong style={{ color: lockedRight?.color }}>
              {lockedRight?.name}
            </strong>
          </div>
        )}
      </div>
    </div>
  )
}
