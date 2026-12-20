import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { coinGain, coinLose, diceTick, ladderClimb } from '../engine/sound'

const PAIR_SYMBOLS = [
  { id: 'crown', label: '★', color: '#F5B82E' },
  { id: 'bolt', label: '⚡', color: '#38BDF8' },
  { id: 'gem', label: '◆', color: '#A78BFA' },
  { id: 'heart', label: '♥', color: '#F472B6' },
  { id: 'leaf', label: '♣', color: '#3ECF8E' },
  { id: 'flame', label: '▲', color: '#F26457' },
]

function buildShuffledDeck() {
  const cards = [...PAIR_SYMBOLS, ...PAIR_SYMBOLS].map((sym, idx) => ({
    uid: idx,
    ...sym,
    matchedBy: null, // 'my' | 'rival' | null
  }))
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  return cards
}

export default function SyncMatch({ players, teams, onFinish }) {
  const { teamA, teamB } = useMemo(() => {
    if (teams?.teamA?.length && teams?.teamB?.length) return teams
    const mid = Math.ceil(players.length / 2)
    return { teamA: players.slice(0, mid), teamB: players.slice(mid) }
  }, [players, teams])

  const humanOnA = teamA.some((p) => p.type === 'human')
  const myTeam = humanOnA ? teamA : teamB
  const rivalTeam = humanOnA ? teamB : teamA

  const [deck, setDeck] = useState(() => buildShuffledDeck())
  const [flipped, setFlipped] = useState([]) // up to 2 card indices
  const [myScore, setMyScore] = useState(0)
  const [rivalScore, setRivalScore] = useState(0)
  const [turnSide, setTurnSide] = useState('my') // 'my' | 'rival'
  const [myTurnIdx, setMyTurnIdx] = useState(0)
  const [busy, setBusy] = useState(false)

  const seenMapRef = useRef({}) // symbolId -> Set of indices seen
  const finishedRef = useRef(false)
  const deckRef = useRef(deck)
  const myScoreRef = useRef(0)
  const rivalScoreRef = useRef(0)

  useEffect(() => {
    deckRef.current = deck
  }, [deck])

  const activeMyPlayer = myTeam[myTurnIdx % myTeam.length]
  const isHumanTurn = turnSide === 'my' && activeMyPlayer?.type === 'human'

  const finishBoard = useCallback(
    (finalMy, finalRival) => {
      if (finishedRef.current) return
      finishedRef.current = true
      ladderClimb()
      const myWon = finalMy >= finalRival
      const winners = myWon ? myTeam : rivalTeam
      const losers = myWon ? rivalTeam : myTeam
      const rows = [
        ...winners.map((p) => ({
          playerId: p.id,
          score: myWon ? finalMy : finalRival,
          teamWin: true,
          detail: `${myWon ? finalMy : finalRival} pairs`,
        })),
        ...losers.map((p) => ({
          playerId: p.id,
          score: myWon ? finalRival : finalMy,
          teamWin: false,
          detail: `${myWon ? finalRival : finalMy} pairs`,
        })),
      ]
      onFinish(rows)
    },
    [myTeam, rivalTeam, onFinish],
  )

  const resolvePair = useCallback(
    (idxA, idxB, side) => {
      const curDeck = deckRef.current
      const cardA = curDeck[idxA]
      const cardB = curDeck[idxB]
      const isMatch = cardA && cardB && cardA.id === cardB.id

      if (isMatch) {
        coinGain()
        const nextDeck = curDeck.map((c, i) =>
          i === idxA || i === idxB ? { ...c, matchedBy: side } : c,
        )
        deckRef.current = nextDeck
        setDeck(nextDeck)
        if (side === 'my') {
          myScoreRef.current += 1
          setMyScore(myScoreRef.current)
        } else {
          rivalScoreRef.current += 1
          setRivalScore(rivalScoreRef.current)
        }

        const remaining = nextDeck.filter((c) => !c.matchedBy).length
        setTimeout(() => {
          setFlipped([])
          setBusy(false)
          if (remaining === 0) {
            finishBoard(myScoreRef.current, rivalScoreRef.current)
          } else if (side === 'my') {
            setMyTurnIdx((n) => n + 1)
          }
        }, 480)
      } else {
        coinLose()
        setTimeout(() => {
          setFlipped([])
          setBusy(false)
          if (side === 'my') {
            setMyTurnIdx((n) => n + 1)
            setTurnSide('rival')
          } else {
            setTurnSide('my')
          }
        }, 620)
      }
    },
    [finishBoard],
  )

  const recordSeen = useCallback((idx) => {
    const c = deckRef.current[idx]
    if (!c) return
    if (!seenMapRef.current[c.id]) seenMapRef.current[c.id] = new Set()
    seenMapRef.current[c.id].add(idx)
  }, [])

  const handleCardTap = useCallback(
    (idx) => {
      if (busy || finishedRef.current || !isHumanTurn) return
      if (deck[idx]?.matchedBy || flipped.includes(idx)) return
      diceTick(idx)
      recordSeen(idx)
      const next = [...flipped, idx]
      setFlipped(next)
      if (next.length === 2) {
        setBusy(true)
        resolvePair(next[0], next[1], 'my')
      }
    },
    [busy, deck, flipped, isHumanTurn, recordSeen, resolvePair],
  )

  // Automated turn for CPU teammate OR rival duo
  useEffect(() => {
    if (busy || finishedRef.current) return undefined
    const isMyCpuTurn = turnSide === 'my' && activeMyPlayer?.type === 'cpu'
    const isRivalTurn = turnSide === 'rival'
    if (!isMyCpuTurn && !isRivalTurn) return undefined

    const side = isRivalTurn ? 'rival' : 'my'
    const actor = isRivalTurn ? rivalTeam[0] : activeMyPlayer
    const smartChance =
      actor?.difficulty === 'hard'
        ? 0.85
        : actor?.difficulty === 'easy'
          ? 0.3
          : 0.6

    const t = setTimeout(() => {
      if (finishedRef.current) return
      const unmatched = deckRef.current
        .map((c, idx) => ({ c, idx }))
        .filter((x) => !x.c.matchedBy)
      if (unmatched.length < 2) return

      let pickA = null
      let pickB = null

      // Try using remembered pair
      if (Math.random() < smartChance) {
        for (const set of Object.values(seenMapRef.current)) {
          const valid = [...set].filter((i) => !deckRef.current[i]?.matchedBy)
          if (valid.length >= 2) {
            pickA = valid[0]
            pickB = valid[1]
            break
          }
        }
      }

      if (pickA === null) {
        const shuffled = [...unmatched].sort(() => Math.random() - 0.5)
        pickA = shuffled[0].idx
        pickB = shuffled[1].idx
      }

      setBusy(true)
      recordSeen(pickA)
      setFlipped([pickA])
      diceTick(1)
      setTimeout(() => {
        if (finishedRef.current) return
        recordSeen(pickB)
        setFlipped([pickA, pickB])
        diceTick(2)
        resolvePair(pickA, pickB, side)
      }, 360)
    }, 520)

    return () => clearTimeout(t)
  }, [activeMyPlayer, busy, recordSeen, resolvePair, rivalTeam, turnSide])

  return (
    <div className="mg-stage">
      <div className="mg-hud-row">
        <span className="mg-turn-badge tabular">
          Your Duo: <strong>{myScore}</strong>
        </span>
        <span className="mg-variant-badge">
          {turnSide === 'my' ? `${activeMyPlayer?.name}'s Flip` : 'Rival Duo Flipping…'}
        </span>
        <span className="mg-turn-badge tabular">
          Rivals: <strong>{rivalScore}</strong>
        </span>
      </div>

      <div className="sync-grid" role="group" aria-label="2v2 Sync Match cards">
        {deck.map((card, idx) => {
          const isOpen = Boolean(card.matchedBy) || flipped.includes(idx)
          return (
            <button
              key={card.uid}
              type="button"
              className={`bevel-tile sync-card ${isOpen ? 'is-open' : ''} ${card.matchedBy ? `is-matched-${card.matchedBy}` : ''}`}
              disabled={!isHumanTurn || busy || isOpen}
              onPointerDown={(e) => {
                e.preventDefault()
                handleCardTap(idx)
              }}
            >
              <span
                className="sync-card-glyph"
                style={{ color: isOpen ? card.color : undefined }}
              >
                {isOpen ? card.label : '?'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
