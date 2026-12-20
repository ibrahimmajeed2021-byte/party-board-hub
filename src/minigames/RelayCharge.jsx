import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, diceTick, ladderClimb } from '../engine/sound'

function cpuTapPowerPerTick(difficulty) {
  if (difficulty === 'hard') return 2.85 + Math.random() * 0.9
  if (difficulty === 'easy') return 1.45 + Math.random() * 0.7
  return 2.15 + Math.random() * 0.8
}

export default function RelayCharge({ players, teams, onFinish }) {
  const { teamA, teamB } = useMemo(() => {
    if (teams?.teamA?.length && teams?.teamB?.length) return teams
    const mid = Math.ceil(players.length / 2)
    return { teamA: players.slice(0, mid), teamB: players.slice(mid) }
  }, [players, teams])

  // Put the human's team first as "Your Team" (Team A if any human is on Team A, else Team B)
  const humanTeamKey = useMemo(() => {
    if (teamA.some((p) => p.type === 'human')) return 'A'
    if (teamB.some((p) => p.type === 'human')) return 'B'
    return 'A'
  }, [teamA, teamB])

  const myTeam = humanTeamKey === 'A' ? teamA : teamB
  const rivalTeam = humanTeamKey === 'A' ? teamB : teamA

  const [myCharge, setMyCharge] = useState(0) // 0..100
  const [rivalCharge, setRivalCharge] = useState(0) // 0..100
  const [handoffFlash, setHandoffFlash] = useState(false)

  const myChargeRef = useRef(0)
  const rivalChargeRef = useRef(0)
  const finishedRef = useRef(false)
  const handoffTriggeredRef = useRef(false)

  const myPartner1 = myTeam[0]
  const myPartner2 = myTeam[1] || myTeam[0]
  const activeMyRunner = myCharge < 50 ? myPartner1 : myPartner2
  const isMyHumanActive = activeMyRunner?.type === 'human'

  const finishMatch = useCallback(
    (myTeamWon) => {
      if (finishedRef.current) return
      finishedRef.current = true
      ladderClimb()

      const winners = myTeamWon ? myTeam : rivalTeam
      const losers = myTeamWon ? rivalTeam : myTeam
      const winScore = Math.round(myTeamWon ? myChargeRef.current : rivalChargeRef.current)
      const loseScore = Math.round(myTeamWon ? rivalChargeRef.current : myChargeRef.current)

      const rows = [
        ...winners.map((p) => ({
          playerId: p.id,
          score: winScore,
          teamWin: true,
          detail: 'WIN · 100%',
        })),
        ...losers.map((p) => ({
          playerId: p.id,
          score: loseScore,
          teamWin: false,
          detail: `${Math.min(99, loseScore)}%`,
        })),
      ]
      onFinish(rows)
    },
    [myTeam, rivalTeam, onFinish],
  )

  const handleHumanTap = useCallback(() => {
    if (finishedRef.current || !isMyHumanActive) return
    const next = Math.min(100, myChargeRef.current + 3.6)
    myChargeRef.current = next
    setMyCharge(next)
    diceTick(Math.floor(next))

    if (next >= 50 && !handoffTriggeredRef.current) {
      handoffTriggeredRef.current = true
      coinGain()
      setHandoffFlash(true)
      setTimeout(() => setHandoffFlash(false), 650)
    }
    if (next >= 100) {
      finishMatch(true)
    }
  }, [finishMatch, isMyHumanActive])

  // Keyboard Space support
  useEffect(() => {
    function onKeyDown(e) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault()
        handleHumanTap()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleHumanTap])

  // CPU runners loop (both rival team & any CPU partner on myTeam)
  useEffect(() => {
    const interval = setInterval(() => {
      if (finishedRef.current) return

      // My team CPU partner leg
      const runnerA = myChargeRef.current < 50 ? myPartner1 : myPartner2
      if (runnerA && runnerA.type === 'cpu') {
        const nextMy = Math.min(
          100,
          myChargeRef.current + cpuTapPowerPerTick(runnerA.difficulty),
        )
        myChargeRef.current = nextMy
        setMyCharge(nextMy)
        if (nextMy >= 50 && !handoffTriggeredRef.current) {
          handoffTriggeredRef.current = true
          coinGain()
          setHandoffFlash(true)
          setTimeout(() => setHandoffFlash(false), 650)
        }
        if (nextMy >= 100) {
          finishMatch(true)
          return
        }
      }

      // Rival team leg
      const rival1 = rivalTeam[0]
      const rival2 = rivalTeam[1] || rivalTeam[0]
      const rivalRunner = rivalChargeRef.current < 50 ? rival1 : rival2
      const nextRival = Math.min(
        100,
        rivalChargeRef.current +
          cpuTapPowerPerTick(rivalRunner?.difficulty || 'normal'),
      )
      rivalChargeRef.current = nextRival
      setRivalCharge(nextRival)
      if (nextRival >= 100) {
        finishMatch(false)
      }
    }, 150)

    return () => clearInterval(interval)
  }, [finishMatch, myPartner1, myPartner2, rivalTeam])

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-variant-badge">
          2v2 Relay · {myCharge < 50 ? 'Leg 1 (0–50%)' : 'Leg 2 (50–100%)'}
        </span>
        {handoffFlash && (
          <span className="mg-surge-pill">⚡ BATON HANDOFF!</span>
        )}
      </div>

      <p className="mg-prompt">
        {isMyHumanActive ? (
          <>
            <strong>{activeMyRunner.name}</strong>: Tap or mash{' '}
            <strong>SPACE</strong> to charge your team battery!
          </>
        ) : (
          <>
            Teammate <strong>{activeMyRunner?.name}</strong> is charging their leg…
          </>
        )}
      </p>

      <div className="relay-bars">
        <div className="relay-track-card">
          <div className="relay-track-head">
            <span>
              {myTeam.map((p) => p.name).join(' & ')}
            </span>
            <strong className="tabular">{Math.round(myCharge)}%</strong>
          </div>
          <div className="relay-meter">
            <div
              className="relay-fill relay-fill--blue"
              style={{ width: `${myCharge}%` }}
            />
            <span className="relay-midpoint" />
          </div>
        </div>

        <div className="relay-track-card">
          <div className="relay-track-head">
            <span>
              {rivalTeam.map((p) => p.name).join(' & ')}
            </span>
            <strong className="tabular">{Math.round(rivalCharge)}%</strong>
          </div>
          <div className="relay-meter">
            <div
              className="relay-fill relay-fill--coral"
              style={{ width: `${rivalCharge}%` }}
            />
            <span className="relay-midpoint" />
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-lg relay-tap-btn"
        disabled={!isMyHumanActive}
        onPointerDown={(e) => {
          e.preventDefault()
          handleHumanTap()
        }}
      >
        {isMyHumanActive
          ? `CHARGE BATTERY (${activeMyRunner.name})`
          : `CPU Partner Leg (${activeMyRunner?.name})…`}
      </button>
    </div>
  )
}
