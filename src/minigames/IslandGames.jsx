import { artUrl } from '../art'
import { useEffect, useRef, useState } from 'react'
import { coinGain, coinLose } from '../engine/sound'
import './IslandGames.css'

const ROUNDS = 12
const randomLane = (n) => Math.floor(Math.random() * n)
const course = (size, turbo = false) =>
  Array.from({ length: ROUNDS }, (_, i) => {
    const lane = randomLane(size)
    const rawDur = 1300 - i * 45
    return {
      lane,
      decoy: (lane + 1 + randomLane(size - 1)) % size,
      duration: turbo ? Math.max(620, Math.round(rawDur * 0.82)) : rawDur,
    }
  })

function scoreRound(score, hit) {
  const streak = hit ? score.streak + 1 : 0
  return { streak, points: score.points + (hit ? (streak >= 3 ? 150 : 100) : 0) }
}

function IslandRun({ players, onFinish, flying, variant }) {
  const isTurbo = variant?.id === 'turbo'
  const isReverse = variant?.id === 'reverse'
  const [track] = useState(() => course(flying ? 3 : 6, isTurbo))
  const [standings, setStandings] = useState([])
  const human = players.filter((p) => p.type === 'human')[standings.length]
  function record(points) {
    const rows = human ? [...standings, { playerId: human.id, score: points }] : []
    if (rows.length < players.filter((p) => p.type === 'human').length) {
      setStandings(rows)
      return
    }
    players
      .filter((p) => p.type === 'cpu')
      .forEach((p) => {
        const accuracy =
          { easy: 0.42, normal: 0.64, hard: 0.82, master: 0.92 }[p.difficulty] ?? 0.67
        const cpu = track.reduce((s) => scoreRound(s, Math.random() < accuracy), {
          streak: 0,
          points: 0,
        })
        rows.push({ playerId: p.id, score: cpu.points })
      })
    onFinish(
      rows
        .sort((a, b) => b.score - a.score)
        .map((r) => ({ ...r, scoreLabel: r.score + ' pts' })),
    )
  }
  return (
    <Run
      key={human?.id}
      player={human}
      finish={record}
      track={track}
      flying={flying}
      reverse={isReverse}
      pass={standings.length > 0}
    />
  )
}

function Run({ player, finish, track, flying, reverse, pass }) {
  const [ready, setReady] = useState(!pass)
  const [beat, setBeat] = useState(0)
  const [lane, setLane] = useState(1)
  const [score, setScore] = useState({ points: 0, streak: 0 })
  const pick = useRef(flying ? 1 : null)
  const [strike, setStrike] = useState(null)
  const { lane: target, duration, decoy } = track[beat]
  const size = flying ? 3 : 6
  const callback = useRef(finish)
  useEffect(() => {
    callback.current = finish
  }, [finish])

  function choose(i) {
    if (!ready || (!flying && pick.current !== null)) return
    pick.current = i
    if (flying) setLane(i)
    else setStrike(i)
  }
  useEffect(() => {
    if (!ready) return
    function key(e) {
      if (e.repeat) return
      const n = Number(e.key) - 1
      if (n >= 0 && n < size) choose(reverse ? size - 1 - n : n)
      if (flying && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
        e.preventDefault()
        const delta = e.key === 'ArrowRight' ? 1 : -1
        choose(Math.min(2, Math.max(0, pick.current + (reverse ? -delta : delta))))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(
      () => {
        const hit = pick.current === target
        const next = scoreRound(score, hit)
        if (player) (hit ? coinGain : coinLose)()
        if (!player || beat + 1 === ROUNDS) return callback.current(next.points)
        if (!flying) pick.current = null
        setScore(next)
        setStrike(null)
        setBeat(beat + 1)
      },
      player ? duration : 500,
    )
    return () => clearTimeout(timer)
  }, [ready, target, duration, beat, score, flying, player])
  if (!ready)
    return (
      <button className="btn btn-primary btn-full" onClick={() => setReady(true)}>
        Pass to {player.name} · Ready
      </button>
    )
  return (
    <div
      className={'island-run ' + (flying ? 'flight' : 'shore')}
      style={{ '--time': duration + 'ms' }}
    >
      <div className="island-score">
        <b>{player?.name || 'CPU'}</b>
        <span>
          {beat + 1} / {ROUNDS}
        </span>
        <b>
          {score.streak >= 3 && 'Combo! '}
          {score.points} pts
        </b>
      </div>
      <div className="lane-stage">
        {Array.from({ length: size }, (_, i) => (
          <button
            key={i}
            aria-label={'Lane ' + (i + 1)}
            onClick={() => choose(i)}
            className={strike === i ? (i === target ? 'hit' : 'miss') : ''}
          >
            {flying
              ? target === i && <i key={beat} className="gold-gate" />
              : (target === i || decoy === i) && (
                  <img
                    alt={i === target ? 'Crab' : 'Decoy'}
                    key={beat}
                    className={i === decoy ? 'fake' : ''}
                    src={artUrl('arcade/15')}
                  />
                )}
            <b>{i + 1}</b>
          </button>
        ))}
        {flying && (
          <svg
            viewBox="0 0 120 90"
            className="flyer"
            style={{ left: ((lane + 0.5) / 3) * 100 + '%' }}
            aria-hidden="true"
          >
            <path
              fill="#ff3040"
              stroke="white"
              strokeWidth="4"
              d="M54 27Q60 -12 66 27L70 34L114 46V56L70 54L66 70L79 76V84L60 81L41 84V76L54 70L50 54L6 56V46L50 34Z"
            />
            <ellipse
              cx="60"
              cy="37"
              rx="7"
              ry="12"
              fill="#134877"
              stroke="#70edff"
              strokeWidth="3"
            />
            <path d="M22 43V55M98 43V55" stroke="#ffef6b" strokeWidth="8" />
          </svg>
        )}
      </div>
      <div key={beat} className="beat-line" />
    </div>
  )
}
export function RingRush(props) {
  return <IslandRun {...props} flying />
}
export function SnapShore(props) {
  return <IslandRun {...props} flying={false} />
}
