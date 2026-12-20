export const STARTING_COINS = 10
export const MAX_ITEMS_PER_PLAYER = 3

export const MINIGAME_PAYOUTS = {
  1: 10,
  2: 6,
  3: 3,
  4: 1,
}

export const SPACE_COINS = {
  blue: 3,
  red: -3,
  luckySmall: 5,
  luckyBig: 10,
  unlucky: -5,
  bowserPenalty: -15,
}

export const SHOP_ITEMS = {
  doubleDice: {
    id: 'doubleDice',
    name: 'Double Dice',
    icon: '🎲🎲',
    price: 10,
    mode: 'both',
    description: 'Roll two dice (2–12) on your turn.',
  },
  tripleDice: {
    id: 'tripleDice',
    name: 'Triple Dice',
    icon: '🎲✨',
    price: 18,
    mode: 'both',
    description: 'Roll three dice (3–18) on your turn.',
  },
  cursedDice: {
    id: 'cursedDice',
    name: 'Cursed Dice',
    icon: '😈',
    price: 8,
    mode: 'both',
    description: 'Forces a chosen opponent to roll 1–3 on their next turn.',
  },
  customDice: {
    id: 'customDice',
    name: 'Custom Dice',
    icon: '🎯',
    price: 22,
    mode: 'both',
    description: 'Pick your exact roll from 1 to 6.',
  },
  snakeShield: {
    id: 'snakeShield',
    name: 'Snake Shield',
    icon: '🛡️',
    price: 12,
    mode: 'snakes',
    description: 'Automatically blocks the next snake slide.',
  },
  swapPipe: {
    id: 'swapPipe',
    name: 'Swap Pipe',
    icon: '🌀',
    price: 20,
    mode: 'snakes',
    description: 'Swap board positions with a chosen opponent.',
  },
  luckySix: {
    id: 'luckySix',
    name: 'Lucky Six',
    icon: '🍀',
    price: 12,
    mode: 'ludo',
    description: 'Guarantees a 6 on your next Ludo roll.',
  },
  jinxToken: {
    id: 'jinxToken',
    name: 'Jinx Token',
    icon: '⚡',
    price: 10,
    mode: 'ludo',
    description: 'Knocks an opponent token back 3 spaces.',
  },
  coinMagnet: {
    id: 'coinMagnet',
    name: 'Coin Magnet',
    icon: '🧲',
    price: 12,
    mode: 'both',
    description: 'Steal up to 5 coins from a chosen opponent.',
  },
  goldenBoot: {
    id: 'goldenBoot',
    name: 'Golden Boot',
    icon: '🥾',
    price: 16,
    mode: 'both',
    description: 'Doubles your next coin gain bonus this turn.',
  },
  ladderBoost: {
    id: 'ladderBoost',
    name: 'Ladder Boost',
    icon: '🚀',
    price: 14,
    mode: 'snakes',
    description: '+4 bonus tiles after your next ladder climb.',
  },
  boardFlipper: {
    id: 'boardFlipper',
    name: 'Board Flipper',
    icon: '🔄',
    price: 18,
    mode: 'snakes',
    description: 'Immediately flips snakes and ladders for 1 round.',
  },
  safeShield: {
    id: 'safeShield',
    name: 'Safe Shield',
    icon: '🛡️',
    price: 14,
    mode: 'ludo',
    description: 'Protects your active tokens from capture for 1 full round.',
  },
  doubleExit: {
    id: 'doubleExit',
    name: 'Double Exit',
    icon: '🚪',
    price: 16,
    mode: 'ludo',
    description: 'On your next 6, bring up to 2 tokens out of the Home Yard at once.',
  },
  warpBox: {
    id: 'warpBox',
    name: 'Warp Box',
    icon: '📦',
    price: 12,
    mode: 'party',
    description: 'Immediately warps you to a random valid space on the board!',
  },
  goldenPipe: {
    id: 'goldenPipe',
    name: 'Golden Pipe',
    icon: '🎺',
    price: 25,
    mode: 'party',
    homestretchOnly: true,
    description: 'Warps you straight to the space just before the active Star Pedestal!',
  },
  turboShroom: {
    id: 'turboShroom',
    name: 'Turbo Cap',
    icon: '⚡',
    price: 8,
    mode: 'party',
    description: 'Adds +5 bonus spaces to your next dice roll!',
  },
  starWhistle: {
    id: 'starWhistle',
    name: 'Star Whistle',
    icon: '🎵',
    price: 15,
    mode: 'party',
    description: 'Immediately relocates the active Star Pedestal to a new spot!',
  },
  swapMirror: {
    id: 'swapMirror',
    name: 'Swap Mirror',
    icon: '🪞',
    price: 18,
    mode: 'party',
    description: 'Pick an opponent and immediately swap board positions with them!',
  },
  plunderChest: {
    id: 'plunderChest',
    name: 'Plunder Chest',
    icon: '🧰',
    price: 16,
    mode: 'party',
    description: 'Pick an opponent holding items and steal 1 random item from their bag!',
  },
  duelGlove: {
    id: 'duelGlove',
    name: 'Duel Glove',
    icon: '🥊',
    price: 14,
    mode: 'party',
    description: 'Challenge a chosen opponent to an immediate Coin Duel!',
  },
}

export function getShopItemsForMode(mode, { isHomestretch = false } = {}) {
  return Object.values(SHOP_ITEMS).filter((item) => {
    if (item.mode !== 'both' && item.mode !== mode) return false
    if (item.homestretchOnly && !isHomestretch) return false
    return true
  })
}

export function pickRandomModeItem(mode, isTrailing = false) {
  const pool = getShopItemsForMode(mode, { isHomestretch: false })
  if (pool.length === 0) return null

  // Trailing players (3rd/4th) get slightly higher weight on high-value items
  const weighted = pool.map((item) => ({
    item,
    weight: isTrailing && item.price >= 16 ? 2.1 : 1,
  }))
  const total = weighted.reduce((s, e) => s + e.weight, 0)
  let roll = Math.random() * total
  for (const entry of weighted) {
    roll -= entry.weight
    if (roll <= 0) return entry.item
  }
  return pool[pool.length - 1]
}
