export const STAR_COST = 20

const CAR_Y = 0.28

// 3 linked sky-train cars running West (-X, Caboose) -> Center (Lounge Car) -> East (+X, Engine Car)
// Players travel forward along the upper rail toward the Locomotive Star, then loop back via the lower return aisle.
export const GILDED_EXPRESS_NODES = [
  // ===== CAR 1: CABOOSE (x: -10.5 .. -5.2) =====
  { id: 0, x: -10.0, y: CAR_Y, z: 2.2, car: 'caboose', type: 'start', next: [1], label: 'Caboose Deck' },
  { id: 1, x: -8.2, y: CAR_Y, z: 2.2, car: 'caboose', type: 'blue', next: [2] },
  { id: 2, x: -6.4, y: CAR_Y, z: 2.2, car: 'caboose', type: 'lucky', next: [3] },
  {
    id: 3,
    x: -5.4,
    y: CAR_Y,
    z: 0.4,
    car: 'caboose',
    type: 'item',
    next: [4, 24],
    branchLabels: { 4: 'Lounge Car →', 24: 'Caboose Roof Loop' },
  },

  // ===== CAR 2: LOUNGE CAR (x: -3.2 .. 3.2) =====
  { id: 4, x: -2.8, y: CAR_Y, z: 2.2, car: 'lounge', type: 'blue', next: [5] },
  { id: 5, x: -1.0, y: CAR_Y, z: 2.2, car: 'lounge', type: 'shop', next: [6, 25], branchLabels: { 6: 'Dining car', 25: 'Lounge battle' } },
  { id: 6, x: 0.8, y: CAR_Y, z: 2.2, car: 'lounge', type: 'event', next: [7] },
  { id: 7, x: 2.6, y: CAR_Y, z: 2.2, car: 'lounge', type: 'red', next: [8] },
  {
    id: 8,
    x: 2.8,
    y: CAR_Y,
    z: 0.2,
    car: 'lounge',
    type: 'blue',
    starSpot: true,
    next: [9, 19],
    branchLabels: { 9: 'Engine Car →', 19: 'Lounge Return ←' },
  },

  // ===== CAR 3: ENGINE CAR (x: 5.2 .. 10.6) =====
  { id: 9, x: 5.6, y: CAR_Y, z: 2.2, car: 'engine', type: 'lucky', next: [10] },
  { id: 10, x: 7.4, y: CAR_Y, z: 2.2, car: 'engine', type: 'item', next: [11] },
  { id: 11, x: 9.2, y: CAR_Y, z: 1.8, car: 'engine', type: 'blue', starSpot: true, next: [12] },
  { id: 12, x: 10.2, y: CAR_Y, z: 0.0, car: 'engine', type: 'blue', starSpot: true, isLocomotiveStar: true, next: [13], label: 'Locomotive Nose' },
  { id: 13, x: 9.2, y: CAR_Y, z: -1.8, car: 'engine', type: 'event', next: [14] },
  { id: 14, x: 7.4, y: CAR_Y, z: -2.2, car: 'engine', type: 'chanceTime', next: [15] },
  { id: 15, x: 5.6, y: CAR_Y, z: -2.2, car: 'engine', type: 'bowser', next: [16] },

  // ===== RETURN AISLE: ENGINE -> LOUNGE -> CABOOSE =====
  { id: 16, x: 2.6, y: CAR_Y, z: -2.2, car: 'lounge', type: 'vs', next: [17] },
  { id: 17, x: 0.8, y: CAR_Y, z: -2.2, car: 'lounge', type: 'unlucky', next: [18] },
  { id: 18, x: -1.0, y: CAR_Y, z: -2.2, car: 'lounge', type: 'shop', starSpot: true, next: [19] },
  { id: 19, x: -2.8, y: CAR_Y, z: -2.2, car: 'lounge', type: 'event', next: [20] },

  // ===== CABOOSE RETURN =====
  { id: 20, x: -5.6, y: CAR_Y, z: -2.2, car: 'caboose', type: 'phantom', next: [21] },
  { id: 21, x: -7.4, y: CAR_Y, z: -2.2, car: 'caboose', type: 'red', next: [22] },
  { id: 22, x: -9.2, y: CAR_Y, z: -2.0, car: 'caboose', type: 'chanceTime', next: [23] },
  { id: 23, x: -10.2, y: CAR_Y, z: -0.2, car: 'caboose', type: 'item', next: [0] },
  { id: 24, x: -7.4, y: CAR_Y, z: 0.0, car: 'caboose', type: 'lucky', next: [21] },
  { id: 25, x: -1.0, y: CAR_Y, z: 0.0, car: 'lounge', type: 'vs', starSpot: true, next: [6] },
]

export const GILDED_NODE_MAP = Object.fromEntries(
  GILDED_EXPRESS_NODES.map((n) => [n.id, n]),
)

const ENGINE_STAR_NODES = [12, 11]
const LOUNGE_STAR_NODES = [8, 18, 25]

export function getNextOptionsForNode(nodeId) {
  const node = GILDED_NODE_MAP[nodeId]
  if (!node) return []
  return [...node.next]
}

export function pickNextStarNode(currentStarId = null) {
  // Always start on the Locomotive Nose (Node 12), then alternate Engine <-> Lounge
  if (currentStarId === null) return 12
  const current = GILDED_NODE_MAP[currentStarId]
  const pool = current?.car === 'engine' ? LOUNGE_STAR_NODES : ENGINE_STAR_NODES
  return pool[Math.floor(Math.random() * pool.length)]
}

export function shortestDistanceToNode(startId, goalId) {
  if (startId === goalId) return 0
  const visited = new Set([startId])
  const queue = [{ id: startId, dist: 0 }]
  while (queue.length > 0) {
    const { id, dist } = queue.shift()
    const neighbors = getNextOptionsForNode(id)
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

export function getCarLabel(nodeId) {
  const car = GILDED_NODE_MAP[nodeId]?.car
  if (car === 'engine') return 'Engine Car'
  if (car === 'lounge') return 'Lounge Car'
  return 'Caboose'
}

// Car Shift helper: moves a player from Caboose <-> Lounge <-> Engine while preserving relative feel
export function shiftNodeByCar(nodeId, direction = 1) {
  const car = GILDED_NODE_MAP[nodeId]?.car
  if (direction > 0) {
    if (car === 'caboose') return 4
    if (car === 'lounge') return 9
    return 12
  }
  if (car === 'engine') return 6
  if (car === 'lounge') return 1
  return 0
}

// Step back 2 tiles for Caboose Ticket Check penalty
export function getCabooseKnockbackNode(nodeId) {
  if (nodeId === 2) return 0
  if (nodeId === 1) return 0
  if (nodeId === 3) return 1
  if (nodeId === 20) return 22
  if (nodeId === 21) return 23
  if (nodeId === 24) return 0
  return 0
}
