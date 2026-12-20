export const BONUS_STAR_POOL = [
  {
    id: 'minigame',
    title: 'Minigame Star',
    mode: 'max',
    getValue: (p) => p.stats?.minigameWins ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most minigame victories (${val} win${val === 1 ? '' : 's'})`
        : 'No minigame wins recorded',
    requirePositive: true,
  },
  {
    id: 'rich',
    title: 'Rich Star',
    mode: 'max',
    getValue: (p) => p.stats?.maxCoins ?? p.coins ?? 0,
    formatSubtitle: (val) => `Highest coin peak (${val} coins)`,
    requirePositive: false,
  },
  {
    id: 'eventful',
    title: 'Eventful Star',
    mode: 'max',
    getValue: (p) => p.stats?.eventSpaces ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most Event spaces landed on (${val})`
        : 'No Event spaces landed on',
    requirePositive: true,
  },
  {
    id: 'item',
    title: 'Item Star',
    mode: 'max',
    getValue: (p) => p.stats?.itemsUsed ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most items used (${val})`
        : 'No items used this match',
    requirePositive: true,
  },
  {
    id: 'sightseer',
    title: 'Sightseer Star',
    mode: 'max',
    getValue: (p) => p.stats?.spacesMoved ?? 0,
    formatSubtitle: (val) => `Most spaces traveled (${val} spaces)`,
    requirePositive: true,
  },
  {
    id: 'slowpoke',
    title: 'Slowpoke Star',
    mode: 'min',
    getValue: (p) => p.stats?.spacesMoved ?? 0,
    formatSubtitle: (val) => `Fewest spaces traveled (${val} spaces)`,
    requirePositive: false,
  },
  {
    id: 'misfortune',
    title: 'Misfortune Star',
    mode: 'max',
    getValue: (p) => p.stats?.misfortuneSpaces ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most Red & Unlucky spaces (${val})`
        : 'No Red or Unlucky landings',
    requirePositive: true,
  },
  {
    id: 'shopping',
    title: 'Shopping Star',
    mode: 'max',
    getValue: (p) => p.stats?.itemsBought ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most items bought at Shops (${val})`
        : 'No Shop purchases recorded',
    requirePositive: true,
  },
  {
    id: 'chaos',
    title: 'Chaos Star',
    mode: 'max',
    getValue: (p) => p.stats?.chaosSpaces ?? 0,
    formatSubtitle: (val) =>
      val > 0
        ? `Most Chaos spaces survived (${val})`
        : 'No Chaos spaces landed on',
    requirePositive: true,
  },
]

export function pickRandomBonusStarIds(count = 2) {
  const shuffled = [...BONUS_STAR_POOL].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count).map((b) => b.id)
}

export function getBonusStarDef(id) {
  return BONUS_STAR_POOL.find((b) => b.id === id) || BONUS_STAR_POOL[0]
}

export function evaluateBonusStarAwards(players, selectedIds) {
  if (!players || players.length === 0) return []
  return selectedIds.map((id) => {
    const def = getBonusStarDef(id)
    const values = players.map((p) => def.getValue(p))
    const targetVal =
      def.mode === 'min' ? Math.min(...values) : Math.max(...values)
    const winners =
      def.requirePositive && targetVal <= 0
        ? []
        : players.filter((p) => def.getValue(p) === targetVal)

    return {
      id: def.id,
      title: def.title,
      subtitle: def.formatSubtitle(targetVal),
      winners,
    }
  })
}
