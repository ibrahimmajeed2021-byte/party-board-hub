export const LUDO_GRID_SIZE = 15
export const TRACK_LENGTH = 52
export const HOME_COLUMN_START = 51 // progress 51..55
export const FINISH_PROGRESS = 56 // exact roll required to reach 56
export const TOKENS_PER_PLAYER = 4

// 52-space clockwise outer track coordinates (row, col) on a 15x15 cross grid
export const OUTER_TRACK = [
  // 0..4 (West arm top row, going right) -> 0 is Seat 0 Start
  { row: 6, col: 1 },
  { row: 6, col: 2 },
  { row: 6, col: 3 },
  { row: 6, col: 4 },
  { row: 6, col: 5 },
  // 5..10 (North arm left col, going up)
  { row: 5, col: 6 },
  { row: 4, col: 6 },
  { row: 3, col: 6 },
  { row: 2, col: 6 },
  { row: 1, col: 6 },
  { row: 0, col: 6 },
  // 11..12 (North tip & top-right)
  { row: 0, col: 7 },
  { row: 0, col: 8 },
  // 13..17 (North arm right col, going down) -> 13 is Seat 1 Start
  { row: 1, col: 8 },
  { row: 2, col: 8 },
  { row: 3, col: 8 },
  { row: 4, col: 8 },
  { row: 5, col: 8 },
  // 18..23 (East arm top row, going right)
  { row: 6, col: 9 },
  { row: 6, col: 10 },
  { row: 6, col: 11 },
  { row: 6, col: 12 },
  { row: 6, col: 13 },
  { row: 6, col: 14 },
  // 24..25 (East tip & bottom-right)
  { row: 7, col: 14 },
  { row: 8, col: 14 },
  // 26..30 (East arm bottom row, going left) -> 26 is Seat 2 Start
  { row: 8, col: 13 },
  { row: 8, col: 12 },
  { row: 8, col: 11 },
  { row: 8, col: 10 },
  { row: 8, col: 9 },
  // 31..36 (South arm right col, going down)
  { row: 9, col: 8 },
  { row: 10, col: 8 },
  { row: 11, col: 8 },
  { row: 12, col: 8 },
  { row: 13, col: 8 },
  { row: 14, col: 8 },
  // 37..38 (South tip & bottom-left)
  { row: 14, col: 7 },
  { row: 14, col: 6 },
  // 39..43 (South arm left col, going up) -> 39 is Seat 3 Start
  { row: 13, col: 6 },
  { row: 12, col: 6 },
  { row: 11, col: 6 },
  { row: 10, col: 6 },
  { row: 9, col: 6 },
  // 44..49 (West arm bottom row, going left)
  { row: 8, col: 5 },
  { row: 8, col: 4 },
  { row: 8, col: 3 },
  { row: 8, col: 2 },
  { row: 8, col: 1 },
  { row: 8, col: 0 },
  // 50..51 (West tip & top-left)
  { row: 7, col: 0 },
  { row: 6, col: 0 },
]

export const SEAT_CONFIG = [
  {
    seat: 0,
    startIndex: 0,
    yardBounds: { rowStart: 0, colStart: 0 },
    yardSlots: [
      { row: 1.7, col: 1.7 },
      { row: 1.7, col: 3.3 },
      { row: 3.3, col: 1.7 },
      { row: 3.3, col: 3.3 },
    ],
    homeColumn: [
      { row: 7, col: 1 },
      { row: 7, col: 2 },
      { row: 7, col: 3 },
      { row: 7, col: 4 },
      { row: 7, col: 5 },
    ],
    finishSlot: { row: 7, col: 6.35 },
  },
  {
    seat: 1,
    startIndex: 13,
    yardBounds: { rowStart: 0, colStart: 9 },
    yardSlots: [
      { row: 1.7, col: 10.7 },
      { row: 1.7, col: 12.3 },
      { row: 3.3, col: 10.7 },
      { row: 3.3, col: 12.3 },
    ],
    homeColumn: [
      { row: 1, col: 7 },
      { row: 2, col: 7 },
      { row: 3, col: 7 },
      { row: 4, col: 7 },
      { row: 5, col: 7 },
    ],
    finishSlot: { row: 6.35, col: 7 },
  },
  {
    seat: 2,
    startIndex: 26,
    yardBounds: { rowStart: 9, colStart: 9 },
    yardSlots: [
      { row: 10.7, col: 10.7 },
      { row: 10.7, col: 12.3 },
      { row: 12.3, col: 10.7 },
      { row: 12.3, col: 12.3 },
    ],
    homeColumn: [
      { row: 7, col: 13 },
      { row: 7, col: 12 },
      { row: 7, col: 11 },
      { row: 7, col: 10 },
      { row: 7, col: 9 },
    ],
    finishSlot: { row: 7, col: 7.65 },
  },
  {
    seat: 3,
    startIndex: 39,
    yardBounds: { rowStart: 9, colStart: 0 },
    yardSlots: [
      { row: 10.7, col: 1.7 },
      { row: 10.7, col: 3.3 },
      { row: 12.3, col: 1.7 },
      { row: 12.3, col: 3.3 },
    ],
    homeColumn: [
      { row: 13, col: 7 },
      { row: 12, col: 7 },
      { row: 11, col: 7 },
      { row: 10, col: 7 },
      { row: 9, col: 7 },
    ],
    finishSlot: { row: 7.65, col: 7 },
  },
]

// 8 safe tiles (4 start squares + 4 star squares)
export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47])

// 2 equally spaced Shops (26 spaces apart)
export const LUDO_SHOP_INDICES = [11, 37]

const TRACK_SPECIAL_MAP = {
  // Start tiles
  0: 'start',
  13: 'start',
  26: 'start',
  39: 'start',
  // Safe Star tiles
  8: 'safe',
  21: 'safe',
  34: 'safe',
  47: 'safe',
  // Shops
  11: 'shop',
  37: 'shop',
  // Item spaces (equally spaced — 13 tiles apart for all 4 seats)
  7: 'item',
  20: 'item',
  33: 'item',
  46: 'item',
  // Lucky
  4: 'lucky',
  17: 'lucky',
  30: 'lucky',
  43: 'lucky',
  // Unlucky
  10: 'unlucky',
  23: 'unlucky',
  36: 'unlucky',
  49: 'unlucky',
  // Event
  6: 'event',
  32: 'event',
  // Chance Time
  19: 'chanceTime',
  45: 'chanceTime',
  // Bowser
  24: 'bowser',
  50: 'bowser',
  // Red (-3)
  3: 'red',
  15: 'red',
  29: 'red',
  41: 'red',
  // Blue (+3)
  2: 'blue',
  5: 'blue',
  9: 'blue',
  12: 'blue',
  16: 'blue',
  22: 'blue',
  25: 'blue',
  28: 'blue',
  31: 'blue',
  35: 'blue',
  38: 'blue',
  42: 'blue',
  48: 'blue',
  51: 'blue',
}

export function getSeatsForPlayerCount(count) {
  if (count === 2) return [0, 2]
  if (count === 3) return [0, 1, 2]
  return [0, 1, 2, 3]
}

export function getTrackTileType(trackIndex) {
  const normalized = ((trackIndex % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH
  return TRACK_SPECIAL_MAP[normalized] || 'normal'
}

export function getTrackIndexForProgress(seat, progress) {
  if (progress < 0 || progress >= HOME_COLUMN_START) return null
  const cfg = SEAT_CONFIG[seat]
  return (cfg.startIndex + progress) % TRACK_LENGTH
}

export function getTokenGridCoords(seat, tokenIdx, progress) {
  const cfg = SEAT_CONFIG[seat]
  if (progress < 0) {
    return cfg.yardSlots[tokenIdx % 4]
  }
  if (progress < HOME_COLUMN_START) {
    const trackIdx = (cfg.startIndex + progress) % TRACK_LENGTH
    return OUTER_TRACK[trackIdx]
  }
  if (progress < FINISH_PROGRESS) {
    return cfg.homeColumn[progress - HOME_COLUMN_START]
  }
  return cfg.finishSlot
}

export function getLegalLudoMoves(player, rollTotal, canExitYard) {
  const moves = []
  player.tokens.forEach((progress, tokenIdx) => {
    if (progress === FINISH_PROGRESS) return
    if (progress === -1) {
      if (canExitYard) {
        moves.push({ tokenIdx, from: -1, to: 0, isExit: true })
      }
      return
    }
    const target = progress + rollTotal
    if (target <= FINISH_PROGRESS) {
      moves.push({ tokenIdx, from: progress, to: target, isExit: false })
    }
  })
  return moves
}
