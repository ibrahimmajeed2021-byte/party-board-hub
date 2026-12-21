export const STAR_COST = 20
export const DISCOUNTED_STAR_COST = 15

const BOARDWALK_Y = 0.25
const SHOAL_Y = -0.04

export const TIDEPOOL_ATOLL_NODES = [
  // ===== OUTER WOODEN BOARDWALK LOOP (Nodes 0..19) =====
  { id: 0, x: -8.4, y: BOARDWALK_Y, z: 6.2, zone: 'boardwalk', type: 'start', next: [1], label: 'Pier Start' },
  { id: 1, x: -5.2, y: BOARDWALK_Y, z: 8.8, zone: 'boardwalk', type: 'blue', next: [2] },
  {
    id: 2,
    x: -1.6,
    y: BOARDWALK_Y,
    z: 8.6,
    zone: 'boardwalk',
    type: 'lucky',
    next: [3],
    lowTideShortcutTo: 20,
    branchLabels: { 3: 'South Boardwalk', 20: 'Lagoon Shoal (Low Tide)' },
  },
  { id: 3, x: 2.0, y: BOARDWALK_Y, z: 7.8, zone: 'boardwalk', type: 'blue', next: [4] },
  { id: 4, x: 5.2, y: BOARDWALK_Y, z: 6.6, zone: 'boardwalk', type: 'item', next: [5] },
  { id: 5, x: 7.6, y: BOARDWALK_Y, z: 4.2, zone: 'boardwalk', type: 'red', next: [6] },
  { id: 6, x: 8.4, y: BOARDWALK_Y, z: 1.0, zone: 'boardwalk', type: 'blue', starSpot: true, next: [7] },
  { id: 7, x: 8.0, y: BOARDWALK_Y, z: -2.4, zone: 'boardwalk', type: 'event', next: [8] },
  {
    id: 8,
    x: 6.4,
    y: BOARDWALK_Y,
    z: -5.6,
    zone: 'boardwalk',
    type: 'blue',
    next: [9],
    lowTideShortcutTo: 24,
    branchLabels: { 9: 'North Boardwalk', 24: 'Coral Sandbar (Low Tide)' },
  },
  { id: 9, x: 3.6, y: BOARDWALK_Y, z: -7.6, zone: 'boardwalk', type: 'unlucky', next: [10] },
  { id: 10, x: 0.2, y: BOARDWALK_Y, z: -8.2, zone: 'boardwalk', type: 'shop', next: [11] },
  { id: 11, x: -3.2, y: BOARDWALK_Y, z: -7.8, zone: 'boardwalk', type: 'blue', starSpot: true, next: [12] },
  { id: 12, x: -6.2, y: BOARDWALK_Y, z: -6.0, zone: 'boardwalk', type: 'chanceTime', next: [13] },
  { id: 13, x: -8.0, y: BOARDWALK_Y, z: -3.2, zone: 'boardwalk', type: 'bowser', next: [14] },
  { id: 14, x: -8.4, y: BOARDWALK_Y, z: 0.2, zone: 'boardwalk', type: 'vs', next: [15] },
  { id: 15, x: -8.4, y: BOARDWALK_Y, z: 3.0, zone: 'boardwalk', type: 'item', starSpot: true, next: [16] },
  { id: 16, x: -6.2, y: BOARDWALK_Y, z: 4.2, zone: 'boardwalk', type: 'event', next: [17] },
  { id: 17, x: -4.0, y: BOARDWALK_Y, z: 5.4, zone: 'boardwalk', type: 'shop', next: [18] },
  { id: 18, x: -6.2, y: BOARDWALK_Y, z: 6.8, zone: 'boardwalk', type: 'phantom', next: [0] },

  // ===== CENTRAL LAGOON SHOAL SHORTCUTS (Nodes 19..26, Low Tide Paths) =====
  { id: 19, x: -3.0, y: SHOAL_Y, z: 2.2, zone: 'shoal', isLagoonTile: true, type: 'blue', next: [15] },
  { id: 20, x: -1.2, y: SHOAL_Y, z: 4.8, zone: 'shoal', isLagoonTile: true, type: 'blue', next: [21] },
  { id: 21, x: -0.4, y: SHOAL_Y, z: 1.8, zone: 'shoal', isLagoonTile: true, type: 'lucky', starSpot: true, next: [22, 26], branchLabels: { 22: 'North reef', 26: 'Battle cove' } },
  {
    id: 22,
    x: 0.2,
    y: SHOAL_Y,
    z: -1.4,
    zone: 'shoal',
    isLagoonTile: true,
    type: 'event',
    next: [23, 19],
    branchLabels: { 23: 'North Shoal', 19: 'West Lagoon' },
  },
  { id: 23, x: 0.2, y: SHOAL_Y, z: -4.8, zone: 'shoal', isLagoonTile: true, type: 'item', starSpot: true, next: [10] },
  { id: 24, x: 4.0, y: SHOAL_Y, z: -3.4, zone: 'shoal', isLagoonTile: true, type: 'blue', next: [25] },
  { id: 25, x: 2.4, y: SHOAL_Y, z: -0.6, zone: 'shoal', isLagoonTile: true, type: 'chanceTime', starSpot: true, next: [22] },
  { id: 26, x: 4.4, y: SHOAL_Y, z: 2.4, zone: 'shoal', isLagoonTile: true, type: 'vs', next: [6] },
]

export const TIDEPOOL_NODE_MAP = Object.fromEntries(
  TIDEPOOL_ATOLL_NODES.map((n) => [n.id, n]),
)

const BOARDWALK_STAR_NODES = TIDEPOOL_ATOLL_NODES.filter(
  (n) => n.starSpot && n.zone === 'boardwalk',
).map((n) => n.id)

const SHOAL_STAR_NODES = TIDEPOOL_ATOLL_NODES.filter(
  (n) => n.starSpot && n.zone === 'shoal',
).map((n) => n.id)

export function getNextOptionsForNode(nodeId, gimmickState = {}) {
  const node = TIDEPOOL_NODE_MAP[nodeId]
  if (!node) return []
  const isLowTide = gimmickState?.tide !== 'high'
  const opts = [...node.next]
  if (isLowTide && node.lowTideShortcutTo !== undefined) {
    if (!opts.includes(node.lowTideShortcutTo)) {
      opts.push(node.lowTideShortcutTo)
    }
  }
  return opts
}

export function pickNextStarNode(currentStarId = null) {
  const current = currentStarId !== null ? TIDEPOOL_NODE_MAP[currentStarId] : null
  const pool =
    current?.zone === 'shoal'
      ? BOARDWALK_STAR_NODES
      : current?.zone === 'boardwalk'
        ? SHOAL_STAR_NODES
        : BOARDWALK_STAR_NODES
  return pool[Math.floor(Math.random() * pool.length)]
}

export function shortestDistanceToNode(startId, goalId, gimmickState = {}) {
  if (startId === goalId) return 0
  const visited = new Set([startId])
  const queue = [{ id: startId, dist: 0 }]
  while (queue.length > 0) {
    const { id, dist } = queue.shift()
    const neighbors = getNextOptionsForNode(id, gimmickState)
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

export function getZoneLabel(nodeId) {
  const node = TIDEPOOL_NODE_MAP[nodeId]
  if (!node) return 'Atoll'
  return node.zone === 'shoal' ? 'Lagoon' : 'Boardwalk'
}
