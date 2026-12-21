export const STAR_COST = 20
export const EXPRESS_LIFT_COST = 5

const LOWER_Y = 0
const UPPER_Y = 2.35

export const SKYLINE_SPIRE_NODES = [
  // ===== LOWER PLAZA (Nodes 0..17, y = 0) =====
  { id: 0, x: -7.5, y: LOWER_Y, z: 7.2, tier: 'lower', type: 'start', next: [1], label: 'Start Plaza' },
  { id: 1, x: -4.5, y: LOWER_Y, z: 7.6, tier: 'lower', type: 'blue', next: [2] },
  { id: 2, x: -1.5, y: LOWER_Y, z: 7.6, tier: 'lower', type: 'lucky', next: [3] },
  {
    id: 3,
    x: 1.8,
    y: LOWER_Y,
    z: 7.4,
    tier: 'lower',
    type: 'blue',
    isExpressLift: true,
    next: [4, 18],
    branchLabels: { 4: 'Lower Plaza', 18: 'Lift · 5 coins' },
  },
  { id: 4, x: 5.0, y: LOWER_Y, z: 7.0, tier: 'lower', type: 'red', next: [5] },
  { id: 5, x: 7.6, y: LOWER_Y, z: 5.0, tier: 'lower', type: 'item', next: [6] },
  { id: 6, x: 8.2, y: LOWER_Y, z: 1.8, tier: 'lower', type: 'blue', starSpot: true, next: [7] },
  { id: 7, x: 8.0, y: LOWER_Y, z: -1.4, tier: 'lower', type: 'event', next: [8] },
  { id: 8, x: 7.2, y: LOWER_Y, z: -4.6, tier: 'lower', type: 'unlucky', next: [9] },
  {
    id: 9,
    x: 4.8,
    y: LOWER_Y,
    z: -7.0,
    tier: 'lower',
    type: 'blue',
    next: [10, 22],
    branchLabels: { 10: 'North Plaza', 22: 'Sky Ramp ↑' },
  },
  { id: 10, x: 1.6, y: LOWER_Y, z: -7.6, tier: 'lower', type: 'chanceTime', next: [11] },
  { id: 11, x: -1.8, y: LOWER_Y, z: -7.6, tier: 'lower', type: 'blue', starSpot: true, next: [12] },
  { id: 12, x: -5.0, y: LOWER_Y, z: -7.0, tier: 'lower', type: 'bowser', next: [13] },
  { id: 13, x: -7.5, y: LOWER_Y, z: -4.8, tier: 'lower', type: 'shop', next: [14] },
  { id: 14, x: -8.2, y: LOWER_Y, z: -1.6, tier: 'lower', type: 'vs', next: [15] },
  { id: 15, x: -8.2, y: LOWER_Y, z: 1.6, tier: 'lower', type: 'lucky', starSpot: true, next: [16] },
  {
    id: 16,
    x: -7.8,
    y: LOWER_Y,
    z: 4.5,
    tier: 'lower',
    type: 'red',
    surgeShortcutTo: 25,
    next: [17],
    branchLabels: { 17: 'Return to Start', 25: 'Power Surge Bridge ⚡' },
  },
  { id: 17, x: -6.0, y: LOWER_Y, z: 6.2, tier: 'lower', type: 'phantom', next: [0] },

  // ===== UPPER ROOFTOP DECK (Nodes 18..27, y = 2.35) =====
  { id: 18, x: 1.8, y: UPPER_Y, z: 4.2, tier: 'upper', type: 'blue', next: [19] },
  { id: 19, x: 4.2, y: UPPER_Y, z: 2.2, tier: 'upper', type: 'lucky', next: [20] },
  { id: 20, x: 4.4, y: UPPER_Y, z: -0.8, tier: 'upper', type: 'blue', starSpot: true, next: [21] },
  { id: 21, x: 3.4, y: UPPER_Y, z: -3.6, tier: 'upper', type: 'shop', next: [22] },
  { id: 22, x: 0.6, y: UPPER_Y, z: -4.4, tier: 'upper', type: 'event', next: [23] },
  {
    id: 23,
    x: -2.2,
    y: UPPER_Y,
    z: -4.0,
    tier: 'upper',
    type: 'red',
    next: [24, 12],
    branchLabels: { 24: 'West Rooftop', 12: 'Drop to Plaza' },
  },
  { id: 24, x: -4.4, y: UPPER_Y, z: -1.8, tier: 'upper', type: 'vs', starSpot: true, next: [25] },
  { id: 25, x: -4.4, y: UPPER_Y, z: 1.4, tier: 'upper', type: 'item', next: [26] },
  { id: 26, x: -2.4, y: UPPER_Y, z: 3.8, tier: 'upper', type: 'chanceTime', starSpot: true, next: [27, 1], branchLabels: { 27: 'Sky loop', 1: 'Garden slide' } },
  { id: 27, x: -0.2, y: UPPER_Y, z: 1.2, tier: 'upper', type: 'bowser', next: [18] },
]

export const SKYLINE_NODE_MAP = Object.fromEntries(
  SKYLINE_SPIRE_NODES.map((n) => [n.id, n]),
)

export const LOWER_STAR_NODES = SKYLINE_SPIRE_NODES.filter(
  (n) => n.starSpot && n.tier === 'lower',
).map((n) => n.id)

export const UPPER_STAR_NODES = SKYLINE_SPIRE_NODES.filter(
  (n) => n.starSpot && n.tier === 'upper',
).map((n) => n.id)

export function getNextOptionsForNode(nodeId, powerSurgeActive = false) {
  const node = SKYLINE_NODE_MAP[nodeId]
  if (!node) return []
  const opts = [...node.next]
  if (powerSurgeActive && node.surgeShortcutTo !== undefined) {
    if (!opts.includes(node.surgeShortcutTo)) {
      opts.push(node.surgeShortcutTo)
    }
  }
  return opts
}

export function pickNextStarNode(currentStarId = null) {
  const current = currentStarId !== null ? SKYLINE_NODE_MAP[currentStarId] : null
  const pool =
    current?.tier === 'upper'
      ? LOWER_STAR_NODES
      : current?.tier === 'lower'
        ? UPPER_STAR_NODES
        : UPPER_STAR_NODES
  return pool[Math.floor(Math.random() * pool.length)]
}

export function shortestDistanceToNode(startId, goalId, powerSurgeActive = false) {
  if (startId === goalId) return 0
  const visited = new Set([startId])
  const queue = [{ id: startId, dist: 0 }]
  while (queue.length > 0) {
    const { id, dist } = queue.shift()
    const neighbors = getNextOptionsForNode(id, powerSurgeActive)
    for (const nextId of neighbors) {
      if (nextId === goalId) return dist + 1
      if (!visited.has(nextId)) {
        visited.add(nextId)
        queue.push({ id: nextId, dist: dist + 1 })
      }
    }
  }
  return 99
}

export function getAlignmentForSpaceType(spaceType) {
  if (spaceType === 'red' || spaceType === 'unlucky' || spaceType === 'bowser') {
    return 'bad'
  }
  return 'good'
}

export function determinePartyMatchup(players) {
  const good = players.filter((p) => p.alignment !== 'bad')
  const bad = players.filter((p) => p.alignment === 'bad')

  if (players.length !== 4 || good.length === 0 || bad.length === 0) {
    return {
      category: 'ffa',
      label: players.length === 4 ? '4P VS' : `${players.length}P VS`,
      teams: null,
    }
  }

  if (good.length === bad.length) {
    return {
      category: '2v2',
      label: '2v2',
      teams: { good, bad },
    }
  }

  return {
    category: '1v3',
    label: `${Math.min(good.length, bad.length)}v${Math.max(good.length, bad.length)}`,
    teams: { good, bad },
  }
}
