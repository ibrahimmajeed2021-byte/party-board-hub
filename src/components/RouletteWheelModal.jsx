import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  pickWeightedOutcome,
  SPACE_META,
  SPECIAL_OUTCOMES,
} from '../config/spaces'
import { coinGain, coinLose, diceLand, diceTick } from '../engine/sound'
import { SpaceIcon } from './Icons'

const LUCKY_PALETTE = ['#22543d', '#1d4ed8', '#0f766e', '#a16207', '#334155']
const UNLUCKY_PALETTE = ['#7f1d1d', '#9a3412', '#522546', '#334155']

const SHORT_SLICE_LABELS = {
  lucky_coins_5: '+5',
  lucky_coins_8: '+8',
  lucky_random_item: 'ITEM',
  lucky_coins_12: '+12',
  lucky_nudge_2: '+2 ➔',
  unlucky_coins_4: '-4',
  unlucky_coins_6: '-6',
  unlucky_lose_item: '-ITEM',
  unlucky_move_back: '-2 ⬅',
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function buildSlicePath(cx, cy, r, startDeg, endDeg) {
  const start = polarToCartesian(cx, cy, r, endDeg)
  const end = polarToCartesian(cx, cy, r, startDeg)
  const largeArc = endDeg - startDeg > 180 ? 1 : 0
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

function buildSlices(outcomes, spaceType) {
  const palette = spaceType === 'lucky' ? LUCKY_PALETTE : UNLUCKY_PALETTE
  const minAngle = 42
  const totalMin = minAngle * outcomes.length
  const distributable = Math.max(0, 360 - totalMin)
  const totalWeight = outcomes.reduce((s, o) => s + o.weight, 0) || 1

  let cursor = 0
  return outcomes.map((outcome, idx) => {
    const span = minAngle + (outcome.weight / totalWeight) * distributable
    const startDeg = cursor
    const endDeg = cursor + span
    cursor = endDeg
    return {
      outcome,
      startDeg,
      endDeg,
      midDeg: (startDeg + endDeg) / 2,
      fill: palette[idx % palette.length],
      label: SHORT_SLICE_LABELS[outcome.id] || outcome.title.slice(0, 6),
    }
  })
}

function getSliceIndexAtTop(slices, rotationDeg) {
  const pointerAngle = (((360 - (rotationDeg % 360)) % 360) + 360) % 360
  for (let i = 0; i < slices.length; i += 1) {
    if (pointerAngle >= slices[i].startDeg && pointerAngle < slices[i].endDeg) {
      return i
    }
  }
  return 0
}

export default function RouletteWheelModal({ spaceType, player, onComplete }) {
  const outcomes = useMemo(() => SPECIAL_OUTCOMES[spaceType] || [], [spaceType])
  const slices = useMemo(
    () => buildSlices(outcomes, spaceType),
    [outcomes, spaceType],
  )

  const [phase, setPhase] = useState('spinning') // spinning | decelerating | locked
  const [chosenOutcome, setChosenOutcome] = useState(null)
  const [pointerTick, setPointerTick] = useState(false)

  const wheelElRef = useRef(null)
  const angleRef = useRef(0)
  const lastSliceRef = useRef(-1)
  const decelRef = useRef(null) // { startAngle, targetAngle, startTime, durationMs, outcome, holdMs }
  const stoppedRef = useRef(false)
  const phaseRef = useRef('spinning')

  // Continuous 60fps RAF loop for energetic spin + smooth quartic coast-to-stop
  useEffect(() => {
    let rafId = 0
    let lastTime = performance.now()
    let tickCount = 0
    let closeTimer = null

    function frame(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now

      if (phaseRef.current === 'spinning') {
        angleRef.current += 340 * dt
        if (wheelElRef.current) {
          wheelElRef.current.style.transform = `rotate(${angleRef.current}deg)`
        }
      } else if (phaseRef.current === 'decelerating' && decelRef.current) {
        const d = decelRef.current
        const t = Math.min(1, (now - d.startTime) / d.durationMs)
        // Smooth quartic ease-out for weighty physical coasting
        const ease = 1 - Math.pow(1 - t, 4)
        const currentAngle = d.startAngle + (d.targetAngle - d.startAngle) * ease
        angleRef.current = currentAngle

        if (wheelElRef.current) {
          wheelElRef.current.style.transform = `rotate(${currentAngle}deg)`
        }

        // Fire diceTick + needle bounce every time a slice boundary crosses the top pointer
        const sliceIdx = getSliceIndexAtTop(slices, currentAngle)
        if (sliceIdx !== lastSliceRef.current) {
          lastSliceRef.current = sliceIdx
          tickCount += 1
          diceTick(tickCount)
          setPointerTick(true)
          setTimeout(() => setPointerTick(false), 70)
        }

        if (t >= 1) {
          phaseRef.current = 'locked'
          setPhase('locked')
          diceLand()
          if (spaceType === 'lucky') coinGain()
          else coinLose()

          closeTimer = setTimeout(() => {
            onComplete(d.outcome)
          }, d.holdMs)
          return
        }
      }

      rafId = requestAnimationFrame(frame)
    }

    rafId = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(rafId)
      if (closeTimer) clearTimeout(closeTimer)
    }
  }, [slices, spaceType, onComplete])

  const triggerStop = useCallback(() => {
    if (stoppedRef.current || slices.length === 0) return
    stoppedRef.current = true

    const picked = pickWeightedOutcome(spaceType) || outcomes[0]
    const slice = slices.find((s) => s.outcome.id === picked.id) || slices[0]

    const isCpu = player?.type === 'cpu'
    const startAngle = angleRef.current
    const currMod = ((startAngle % 360) + 360) % 360
    const desiredMod = (360 - slice.midDeg + 360) % 360
    const forward = (desiredMod - currMod + 360) % 360
    const extraTurns = isCpu ? 2 : 2
    const targetAngle = startAngle + extraTurns * 360 + forward

    lastSliceRef.current = getSliceIndexAtTop(slices, startAngle)
    decelRef.current = {
      startAngle,
      targetAngle,
      startTime: performance.now(),
      durationMs: isCpu ? 1750 : 2180,
      outcome: picked,
      holdMs: isCpu ? 950 : 1320,
    }

    setChosenOutcome(picked)
    phaseRef.current = 'decelerating'
    setPhase('decelerating')
  }, [slices, spaceType, outcomes, player])

  // CPU auto-stop after ~0.75s
  useEffect(() => {
    if (!player || player.type !== 'cpu') return undefined
    const t = setTimeout(() => triggerStop(), 750)
    return () => clearTimeout(t)
  }, [player, triggerStop])

  // Human Spacebar stop
  useEffect(() => {
    if (!player || player.type === 'cpu') return undefined
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        triggerStop()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [player, triggerStop])

  if (!player) return null
  const meta = SPACE_META[spaceType] || SPACE_META.lucky
  const isHumanSpinning = phase === 'spinning' && player.type === 'human'

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.label} Roulette`}
      onPointerDown={(e) => {
        if (isHumanSpinning) {
          e.preventDefault()
          triggerStop()
        }
      }}
    >
      <div
        className={`modal-card modal-card--${spaceType} modal-card--roulette modal-card--animate`}
      >
        <div className="modal-header">
          <span className={`modal-badge modal-badge--${spaceType}`}>
            <SpaceIcon type={spaceType} size={14} />
            <span>{meta.label}</span>
          </span>
          <div className="modal-player-tag">
            <span
              className="player-dot"
              style={{ backgroundColor: player.color }}
            />
            <span>{player.name}</span>
          </div>
        </div>

        <div className="roulette-stage">
          <div
            className={`roulette-pointer ${pointerTick ? 'is-ticking' : ''}`}
            aria-hidden="true"
          />

          <div ref={wheelElRef} className="roulette-wheel-wrap">
            <svg viewBox="0 0 240 240" className="roulette-svg">
              <circle
                cx="120"
                cy="120"
                r="112"
                fill="#111318"
                stroke="#F5B82E"
                strokeWidth="3"
              />
              {slices.map((s) => {
                const textPos = polarToCartesian(120, 120, 74, s.midDeg)
                const isWinner =
                  phase === 'locked' && chosenOutcome?.id === s.outcome.id
                return (
                  <g key={s.outcome.id}>
                    <path
                      d={buildSlicePath(120, 120, 108, s.startDeg, s.endDeg)}
                      fill={s.fill}
                      stroke={isWinner ? '#F5B82E' : '#111318'}
                      strokeWidth={isWinner ? '3' : '2'}
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill="#F8FAFC"
                      fontSize="13"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${s.midDeg}, ${textPos.x}, ${textPos.y})`}
                    >
                      {s.label}
                    </text>
                  </g>
                )
              })}
              <circle
                cx="120"
                cy="120"
                r="22"
                fill="#191C24"
                stroke="#F5B82E"
                strokeWidth="2.5"
              />
            </svg>
          </div>
        </div>

        <div className="roulette-footer">
          {phase === 'spinning' && (
            <p className="chance-prompt">
              {player.type === 'cpu'
                ? `${player.name} is stopping the wheel...`
                : 'Tap anywhere or press SPACE to stop!'}
            </p>
          )}
          {phase === 'decelerating' && (
            <p className="dice-prompt dice-prompt--muted">Coasting to a stop...</p>
          )}
          {phase === 'locked' && chosenOutcome && (
            <div className="roulette-result-badge">
              <strong>{chosenOutcome.title}</strong>
              <span>{chosenOutcome.description}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
