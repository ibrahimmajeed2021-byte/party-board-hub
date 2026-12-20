export const BOARD_SIZE = 8
export const TOTAL_TILES = 64

// Spaced cleanly across columns so connectors rarely overlap
export const LADDERS = [
  { from: 4, to: 13 },
  { from: 7, to: 23 },
  { from: 20, to: 37 },
  { from: 31, to: 47 },
  { from: 40, to: 56 },
  { from: 51, to: 62 },
]

export const SNAKES = [
  { from: 15, to: 2 },
  { from: 27, to: 11 },
  { from: 34, to: 19 },
  { from: 44, to: 28 },
  { from: 54, to: 38 },
  { from: 60, to: 42 },
]

export const SHOP_TILES = [18, 46]

const SPECIAL_TILE_MAP = {
  1: 'start',
  64: 'finish',
  // Shops (equally spaced)
  18: 'shop',
  46: 'shop',
  // Item spaces (early, mid, late)
  9: 'item',
  32: 'item',
  55: 'item',
  // Lucky spaces
  6: 'lucky',
  24: 'lucky',
  41: 'lucky',
  57: 'lucky',
  // Unlucky spaces
  14: 'unlucky',
  33: 'unlucky',
  52: 'unlucky',
  // Event spaces
  10: 'event',
  30: 'event',
  49: 'event',
  // Chance Time spaces
  22: 'chanceTime',
  45: 'chanceTime',
  59: 'chanceTime',
  // Bowser spaces
  26: 'bowser',
  43: 'bowser',
  61: 'bowser',
  // Red spaces
  3: 'red',
  12: 'red',
  25: 'red',
  36: 'red',
  53: 'red',
  63: 'red',
  // Blue spaces
  5: 'blue',
  8: 'blue',
  16: 'blue',
  17: 'blue',
  21: 'blue',
  29: 'blue',
  35: 'blue',
  39: 'blue',
  48: 'blue',
  50: 'blue',
  58: 'blue',
}

export function getTileCoords(tileNumber) {
  const clamped = Math.max(1, Math.min(TOTAL_TILES, tileNumber))
  const bottomRow = Math.floor((clamped - 1) / BOARD_SIZE)
  const row = BOARD_SIZE - 1 - bottomRow
  const offset = (clamped - 1) % BOARD_SIZE
  const col = bottomRow % 2 === 0 ? offset : BOARD_SIZE - 1 - offset
  return { row, col }
}

export function getTileCenterPercent(tileNumber) {
  const { row, col } = getTileCoords(tileNumber)
  return {
    x: ((col + 0.5) / BOARD_SIZE) * 100,
    y: ((row + 0.5) / BOARD_SIZE) * 100,
  }
}

export function getTileType(tileNumber) {
  return SPECIAL_TILE_MAP[tileNumber] || 'normal'
}

export function getActiveConnections(boardFlipped = false) {
  if (!boardFlipped) {
    return {
      ladders: LADDERS,
      snakes: SNAKES,
    }
  }

  return {
    ladders: SNAKES.map((s) => ({ from: s.to, to: s.from })),
    snakes: LADDERS.map((l) => ({ from: l.to, to: l.from })),
  }
}

export function buildBoardGrid() {
  const grid = Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  )

  for (let tile = 1; tile <= TOTAL_TILES; tile += 1) {
    const { row, col } = getTileCoords(tile)
    grid[row][col] = {
      number: tile,
      type: getTileType(tile),
      row,
      col,
    }
  }

  return grid
}

export const BOARD_GRID = buildBoardGrid()
