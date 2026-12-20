import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose, diceTick, specialSpace } from '../engine/sound'
import { CoinIcon, DuelIcon, TrophyIcon } from './Icons'

function getCpuReactionMs(difficulty = 'normal') {
  if (difficulty === 'hard') return 225 + Math.random() * 110
  if (difficulty === 'easy') return 380 + Math.random() * 190
  return 285 + Math.random() * 150
}

export default function DuelModal({ attacker, defender, onComplete }) {
  const maxWager = Math.max(1, Math.min(attacker?.coins || 0, defender?.coins || 0))
  const halfWager = Math.max(1, Math.floor(maxWager / 2))

  const wagerOptions = useMemo(() => {
    const list = []
    if (maxWager >= 5) list.push({ label: '5 Coins', amount: 5 })
    if (maxWager >= 10) list.push({ label: '10 Coins', amount: 10 })
    if (!list.some((o) => o.amount === halfWager)) {
      list.push({ label: `Half (${halfWager})`, amount: halfWager })
    } else if (maxWager >= 12) {
      list.push({ label: `Half (${halfWager})`, amount: halfWager })
    }
    if (list.length === 0) {
      list.push({ label: `${maxWager} Coin${maxWager === 1 ? '' : 's'}`, amount: maxWager })
    }
    return list
  }, [halfWager, maxWager])

  const [step, setStep] = useState('wager') // 'wager' | 'waiting' | 'go' | 'result'
  const [wager, setWager] = useState(wagerOptions[0]?.amount || 1)
  const [winner, setWinner] = useState(null)
  const [loser, setLoser] = useState(null)
  const [resultNote, setResultNote] = useState('')

  const goTimeRef = useRef(0)
  const resolvedRef = useRef(false)
  const timersRef = useRef([])

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) clearTimeout(id)
    timersRef.current = []
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const finishDuel = useCallback(
    (winPlayer, losePlayer, note) => {
      if (resolvedRef.current) return
      resolvedRef.current = true
      clearTimers()
      setWinner(winPlayer)
      setLoser(losePlayer)
      setResultNote(note)
      setStep('result')
      coinGain()
    },
    [clearTimers],
  )

  const beginShowdown = useCallback(
    (chosenAmount) => {
      const safeWager = Math.max(1, Math.min(maxWager, chosenAmount))
      setWager(safeWager)
      resolvedRef.current = false
      setStep('waiting')
      specialSpace()

      const waitMs = 1250 + Math.random() * 1250
      const goTimer = setTimeout(() => {
        if (resolvedRef.current) return
        goTimeRef.current = performance.now()
        setStep('go')
        diceTick(6)

        // Schedule CPU reaction(s)
        const aCpu = attacker.type === 'cpu'
        const dCpu = defender.type === 'cpu'

        if (aCpu && dCpu) {
          const tA = getCpuReactionMs(attacker.difficulty)
          const tD = getCpuReactionMs(defender.difficulty)
          const winA = tA <= tD
          const cpuTimer = setTimeout(() => {
            finishDuel(
              winA ? attacker : defender,
              winA ? defender : attacker,
              `${(winA ? attacker : defender).name} reacted in ${Math.round(Math.min(tA, tD))}ms!`,
            )
          }, Math.min(tA, tD))
          timersRef.current.push(cpuTimer)
        } else if (aCpu || dCpu) {
          const cpuPlayer = aCpu ? attacker : defender
          const humanPlayer = aCpu ? defender : attacker
          const cpuMs = getCpuReactionMs(cpuPlayer.difficulty)
          const cpuTimer = setTimeout(() => {
            finishDuel(
              cpuPlayer,
              humanPlayer,
              `${cpuPlayer.name} struck first in ${Math.round(cpuMs)}ms!`,
            )
          }, cpuMs)
          timersRef.current.push(cpuTimer)
        }
      }, waitMs)
      timersRef.current.push(goTimer)
    },
    [attacker, defender, finishDuel, maxWager],
  )

  // Auto-pick wager if attacker is CPU
  useEffect(() => {
    if (step !== 'wager' || !attacker || attacker.type !== 'cpu') return undefined
    const pick =
      attacker.difficulty === 'hard'
        ? wagerOptions[wagerOptions.length - 1]
        : wagerOptions[Math.floor(Math.random() * wagerOptions.length)]
    const t = setTimeout(() => {
      beginShowdown(pick?.amount || 1)
    }, 680)
    timersRef.current.push(t)
    return () => clearTimeout(t)
  }, [attacker, beginShowdown, step, wagerOptions])

  // Auto-continue if both players are CPU on result
  useEffect(() => {
    if (step !== 'result') return undefined
    if (attacker?.type === 'cpu' && defender?.type === 'cpu') {
      const t = setTimeout(() => {
        onComplete({ winner, loser, wager })
      }, 1350)
      timersRef.current.push(t)
      return () => clearTimeout(t)
    }
    return undefined
  }, [attacker?.type, defender?.type, loser, onComplete, step, wager, winner])

  const handlePlayerStrike = useCallback(
    (striker) => {
      if (resolvedRef.current) return
      const opponent = striker.id === attacker.id ? defender : attacker
      if (step === 'waiting') {
        coinLose()
        finishDuel(opponent, striker, `${striker.name} jumped early — foul!`)
        return
      }
      if (step === 'go') {
        const ms = Math.max(40, Math.round(performance.now() - goTimeRef.current))
        finishDuel(striker, opponent, `${striker.name} struck in ${ms}ms!`)
      }
    },
    [attacker, defender, finishDuel, step],
  )

  const bothHuman = attacker?.type === 'human' && defender?.type === 'human'
  const singleHuman =
    attacker?.type === 'human'
      ? attacker
      : defender?.type === 'human'
        ? defender
        : null

  // Keyboard shortcuts during showdown
  useEffect(() => {
    if (step !== 'waiting' && step !== 'go') return undefined
    function onKeyDown(e) {
      if (e.repeat) return
      if (bothHuman) {
        if (e.code === 'KeyA') {
          e.preventDefault()
          handlePlayerStrike(attacker)
        } else if (e.code === 'KeyL') {
          e.preventDefault()
          handlePlayerStrike(defender)
        }
      } else if (singleHuman && e.code === 'Space') {
        e.preventDefault()
        handlePlayerStrike(singleHuman)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [attacker, bothHuman, defender, handlePlayerStrike, singleHuman, step])

  if (!attacker || !defender) return null

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Homestretch Coin Duel">
      <div className="modal-card modal-card--duel">
        <div className="modal-header">
          <span className="modal-badge modal-badge--duel">
            <DuelIcon size={14} />
            <span>Homestretch Duel!</span>
          </span>
          <span className="coin-pill tabular">
            <CoinIcon size={13} />
            <span>{step === 'wager' ? `Max ${maxWager}` : `${wager} Pot`}</span>
          </span>
        </div>

        <div className="duel-matchup-bar">
          <div className="duel-fighter">
            <span className="player-dot" style={{ backgroundColor: attacker.color }} />
            <strong>{attacker.name}</strong>
            <span className="duel-coins tabular">{attacker.coins}🪙</span>
          </div>
          <span className="matchup-vs">VS</span>
          <div className="duel-fighter">
            <span className="player-dot" style={{ backgroundColor: defender.color }} />
            <strong>{defender.name}</strong>
            <span className="duel-coins tabular">{defender.coins}🪙</span>
          </div>
        </div>

        {step === 'wager' && (
          <>
            <h3 className="modal-title">Choose Your Coin Wager!</h3>
            <p className="modal-desc">
              {attacker.type === 'cpu'
                ? `${attacker.name} is picking a coin wager…`
                : `${attacker.name}, how many coins are you putting on the line?`}
            </p>
            {attacker.type === 'human' && (
              <div className="duel-wager-grid">
                {wagerOptions.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    className="btn btn-primary duel-wager-btn tabular"
                    onClick={() => beginShowdown(opt.amount)}
                  >
                    <CoinIcon size={15} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {(step === 'waiting' || step === 'go') && (
          <>
            <div className={`duel-signal-pad ${step === 'go' ? 'is-go' : 'is-wait'}`}>
              <div className="duel-signal-label">
                {step === 'go' ? 'STRIKE NOW!' : 'WAIT FOR GREEN…'}
              </div>
              <div className="duel-signal-sub">
                {bothHuman
                  ? `${attacker.name}: Press A · ${defender.name}: Press L`
                  : singleHuman
                    ? 'Tap the button or press Space the instant it turns green!'
                    : 'CPU showdown in progress…'}
              </div>
            </div>

            {bothHuman ? (
              <div className="duel-two-btns">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handlePlayerStrike(attacker)}
                >
                  {attacker.name} (A)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handlePlayerStrike(defender)}
                >
                  {defender.name} (L)
                </button>
              </div>
            ) : singleHuman ? (
              <button
                type="button"
                className={`btn btn-lg btn-full ${step === 'go' ? 'btn-primary' : 'btn-secondary'}`}
                onPointerDown={(e) => {
                  e.preventDefault()
                  handlePlayerStrike(singleHuman)
                }}
              >
                {step === 'go' ? 'TAP NOW!' : 'Hold steady…'}
              </button>
            ) : null}
          </>
        )}

        {step === 'result' && winner && loser && (
          <>
            <div className="duel-result-box">
              <div className="duel-winner-crown">
                <TrophyIcon size={28} />
              </div>
              <h3 className="modal-title">{winner.name} Wins the Duel!</h3>
              <p className="modal-desc">{resultNote}</p>
              <div className="duel-payout-pill tabular">
                <span className="player-dot" style={{ backgroundColor: winner.color }} />
                <strong>{winner.name}</strong> takes <strong>+{wager} coins</strong> from{' '}
                <strong>{loser.name}</strong>!
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => onComplete({ winner, loser, wager })}
            >
              Continue
            </button>
          </>
        )}
      </div>
    </div>
  )
}
