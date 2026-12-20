import { useEffect, useState } from 'react'
import { SPACE_META, SPECIAL_OUTCOMES } from '../config/spaces'
import { getCpuModalDelay } from '../engine/cpuAI'
import { diceLand, diceTick, specialSpace } from '../engine/sound'
import { EventIcon, SpaceIcon } from './Icons'

export default function SpaceEventModal({ event, onConfirm }) {
  const [revealedEvent, setRevealedEvent] = useState(null)
  const [reelIndex, setReelIndex] = useState(0)
  const revealed = Boolean(event && revealedEvent === event)
  const isEventSpace = event?.spaceType === 'event'

  useEffect(() => {
    if (!event) return undefined
    specialSpace()

    const isReelSpace = event.spaceType === 'bowser'
    const pool = SPECIAL_OUTCOMES[event.spaceType] || []
    let step = 0

    const reelInterval =
      isReelSpace && pool.length > 1
        ? setInterval(() => {
            step += 1
            setReelIndex(step % pool.length)
            diceTick(step)
          }, 105)
        : null

    const delayMs = event.spaceType === 'event' ? 1020 : isReelSpace ? 680 : 460
    const spinTimer = setTimeout(() => {
      if (reelInterval) clearInterval(reelInterval)
      setRevealedEvent(event)
      diceLand()
    }, delayMs)

    return () => {
      if (reelInterval) clearInterval(reelInterval)
      clearTimeout(spinTimer)
    }
  }, [event])

  // Keyboard Space/Enter to continue once Stage 2 is revealed (human)
  useEffect(() => {
    if (!event || !revealed || event.player?.type === 'cpu') return undefined
    function onKeyDown(e) {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        e.preventDefault()
        onConfirm()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [event, revealed, onConfirm])

  // CPU auto-advance after Stage 2 (~1.5s for Event Space)
  useEffect(() => {
    if (!event || !revealed) return undefined
    if (event.player?.type !== 'cpu') return undefined

    const delay =
      event.spaceType === 'event'
        ? 1850
        : Math.max(1750, getCpuModalDelay(event.player.difficulty))
    const autoTimer = setTimeout(() => {
      onConfirm()
    }, delay)

    return () => clearTimeout(autoTimer)
  }, [event, revealed, onConfirm])

  if (!event) return null

  const meta = SPACE_META[event.spaceType] || SPACE_META.event
  const { outcome, summary, player } = event
  const pool = SPECIAL_OUTCOMES[event.spaceType] || []
  const spinningEntry = pool[reelIndex % Math.max(1, pool.length)]

  // Stage 1 for Event Space: punchy centered "EVENT SPACE!" splash banner
  if (isEventSpace && !revealed) {
    return (
      <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Event Space">
        <div className="event-splash-banner">
          <div className="event-splash-icon">
            <EventIcon size={34} />
          </div>
          <span className="event-splash-player">
            <span
              className="player-dot"
              style={{ backgroundColor: player.color }}
            />
            <span>{player.name}</span>
          </span>
          <h2 className="event-splash-title">EVENT SPACE!</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div
        className={`modal-card modal-card--${event.spaceType} modal-card--animate`}
      >
        <div className="modal-header">
          <span className={`modal-badge modal-badge--${event.spaceType}`}>
            <SpaceIcon type={event.spaceType} size={14} />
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

        {!revealed ? (
          <div className="modal-spinning">
            <div className="spinner-icon">
              <SpaceIcon type={event.spaceType} size={34} />
            </div>
            {spinningEntry && event.spaceType === 'bowser' ? (
              <div className="reel-preview-pill">{spinningEntry.title}</div>
            ) : (
              <p className="modal-spinning-text">Rolling outcome...</p>
            )}
          </div>
        ) : (
          <div className="modal-result modal-result--pop">
            <div className={`modal-result-emblem emblem--${event.spaceType}`}>
              <SpaceIcon type={event.spaceType} size={28} />
            </div>
            <h3 className="modal-result-title">{outcome.title}</h3>
            <p className="modal-result-desc">{outcome.description}</p>

            {summary && <div className="modal-summary-pill">{summary}</div>}

            <div className="modal-actions">
              {player.type === 'cpu' ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-full"
                  onClick={onConfirm}
                >
                  CPU continuing... (tap to skip)
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={onConfirm}
                >
                  Continue
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
