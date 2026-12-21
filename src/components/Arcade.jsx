import { useMemo, useState } from 'react'
import { MINIGAMES, cover } from '../minigames'
import MinigameHost from './MinigameHost'

export default function Arcade({ players }) {
  const [game, setGame] = useState(null)
  const roster = useMemo(
    () =>
      players.map((p, i) => ({
        ...p,
        name: i ? 'CPU ' + (i + 1) : p.name.trim() || 'Player 1',
        type: i ? 'cpu' : 'human',
        coins: 0,
        stars: 0,
      })),
    [players],
  )
  return (
    <section className="arcade-library">
      <p>Solo practice · Pick a challenge against three CPU rivals</p>
      <div className="arcade-grid">
        {[...MINIGAMES.slice(-2), ...MINIGAMES.slice(0, -2)].map((g) => (
          <button key={g.id} onClick={() => setGame(g)}>
            <img alt="" src={cover(g)} />
            <strong>{g.name}</strong>
            <small>{g.category === 'ffa' ? 'Free-for-all' : g.category}</small>
          </button>
        ))}
      </div>
      {game && (
        <MinigameHost
          arcade
          mode="party"
          players={roster}
          minigame={game}
          round={1}
          onComplete={() => setGame(null)}
        />
      )}
    </section>
  )
}
