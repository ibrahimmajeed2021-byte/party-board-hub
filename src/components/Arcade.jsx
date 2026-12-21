import { useMemo, useState } from 'react'
import { MINIGAMES, cover } from '../minigames'
import MinigameHost from './MinigameHost'

export default function Arcade({ players }) {
  const [game, setGame] = useState(null)
  const [selectedVariants, setSelectedVariants] = useState({})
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

  const orderedGames = useMemo(
    () => [...MINIGAMES.slice(-4), ...MINIGAMES.slice(0, -4)],
    [],
  )

  function getVariantFor(g) {
    const pickedId = selectedVariants[g.id]
    return (
      g.variants?.find((v) => v.id === pickedId) ||
      g.variants?.[0] || { id: 'classic', label: 'Classic' }
    )
  }

  return (
    <section className="arcade-library">
      <p>Solo practice · Pick a challenge and variant against three CPU rivals</p>
      <div className="arcade-grid">
        {orderedGames.map((g) => {
          const activeVar = getVariantFor(g)
          return (
            <div key={g.id} className="arcade-card-wrap">
              <button type="button" onClick={() => setGame(g)}>
                <img alt="" src={cover(g)} />
                <strong>{g.name}</strong>
                <small>
                  {g.category === 'ffa' ? 'Free-for-all' : g.category}
                </small>
              </button>
              {g.variants && g.variants.length > 1 && (
                <div className="arcade-variant-row" role="group" aria-label={`${g.name} variants`}>
                  {g.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      className={`arcade-var-chip ${activeVar.id === v.id ? 'is-active' : ''}`}
                      onClick={() =>
                        setSelectedVariants((prev) => ({ ...prev, [g.id]: v.id }))
                      }
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
      {game && (
        <MinigameHost
          arcade
          mode="party"
          players={roster}
          minigame={game}
          initialVariant={getVariantFor(game)}
          round={1}
          onComplete={() => setGame(null)}
        />
      )}
    </section>
  )
}
