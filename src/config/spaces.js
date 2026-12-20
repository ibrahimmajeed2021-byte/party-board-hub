export const SPACE_META = {
  start: {
    type: 'start',
    label: 'Start',
    shortLabel: 'GO',
    icon: '🚩',
    description: 'Starting tile for all players.',
  },
  finish: {
    type: 'finish',
    label: 'Crown Finish',
    shortLabel: 'WIN',
    icon: '👑',
    description: 'First player to reach the finish wins!',
  },
  normal: {
    type: 'normal',
    label: 'Standard',
    shortLabel: '',
    icon: '',
    description: 'Safe tile.',
  },
  blue: {
    type: 'blue',
    label: 'Blue Space',
    shortLabel: '+3',
    icon: '🪙',
    description: 'Gain 3 coins immediately.',
  },
  red: {
    type: 'red',
    label: 'Red Space',
    shortLabel: '-3',
    icon: '🔻',
    description: 'Lose 3 coins immediately.',
  },
  shop: {
    type: 'shop',
    label: 'Item Shop',
    shortLabel: 'SHOP',
    icon: '🛍️',
    description: 'Browse and buy tactical items.',
  },
  item: {
    type: 'item',
    label: 'Item Space',
    shortLabel: 'ITEM',
    icon: '🎁',
    description: 'Receive a free random item (or +6 coins if bag is full).',
  },
  lucky: {
    type: 'lucky',
    label: 'Lucky Space',
    shortLabel: 'LUCKY',
    icon: '🍀',
    description: 'Spin for bonus coins or a free item!',
  },
  unlucky: {
    type: 'unlucky',
    label: 'Unlucky Space',
    shortLabel: 'OOPS',
    icon: '💥',
    description: 'Watch out — coins, items, or steps are at risk!',
  },
  event: {
    type: 'event',
    label: 'Event Space',
    shortLabel: 'EVENT',
    icon: '✨',
    description: 'Triggers a wild board-wide twist!',
  },
  chanceTime: {
    type: 'chanceTime',
    label: 'Chance Time',
    shortLabel: 'CHANCE',
    icon: '🎰',
    description: '3-cube chaos! Swap coins, items, or positions.',
  },
  bowser: {
    type: 'bowser',
    label: 'Chaos Space',
    shortLabel: 'CHAOS',
    icon: '🔥',
    description: 'Chaos erupts with a wild hazard penalty!',
  },
  vs: {
    type: 'vs',
    label: 'VS Space',
    shortLabel: 'VS',
    icon: '⚔️',
    description: 'Everyone antes into a shared coin pot for an instant 4P showdown!',
  },
  phantom: {
    type: 'phantom',
    label: 'Phantom Booth',
    shortLabel: 'PHANTOM',
    icon: '👻',
    description: 'Hire the Phantom to steal coins for free — or steal a Star for 50 coins!',
  },
}

export const CHANCE_TIME_ACTIONS = [
  {
    id: 'give5',
    label: 'Give 5 Coins',
    shortLabel: 'GIVE 5',
    description: 'Left gives up to 5 coins to Right.',
  },
  {
    id: 'give10',
    label: 'Give 10 Coins',
    shortLabel: 'GIVE 10',
    description: 'Left gives up to 10 coins to Right.',
  },
  {
    id: 'giveAllCoins',
    label: 'Give ALL Coins',
    shortLabel: 'ALL COINS',
    description: 'Left gives ALL coins to Right!',
  },
  {
    id: 'swapCoins',
    label: 'Swap Coins',
    shortLabel: 'SWAP COINS',
    description: 'Left and Right swap coin totals.',
  },
  {
    id: 'giveItem',
    label: 'Give 1 Item',
    shortLabel: 'GIVE ITEM',
    description: 'Left gives 1 random item to Right (or 5 coins).',
  },
  {
    id: 'giveAllItems',
    label: 'Give ALL Items',
    shortLabel: 'ALL ITEMS',
    description: 'Left gives all items to Right (5 coins per overflow).',
  },
  {
    id: 'swapPositions',
    label: 'Swap Positions',
    shortLabel: 'SWAP POS',
    description: 'Left and Right swap board positions!',
  },
]

export const SPECIAL_OUTCOMES = {
  lucky: [
    {
      id: 'lucky_coins_5',
      title: '+5 Bonus Coins!',
      description: 'A sparkling coin pouch drops into your lap.',
      icon: '🪙',
      weight: 40,
      effect: { kind: 'coins', amount: 5 },
    },
    {
      id: 'lucky_coins_8',
      title: '+8 Bonus Coins!',
      description: 'Nice lucky payout! +8 coins added to your stash.',
      icon: '💰',
      weight: 25,
      effect: { kind: 'coins', amount: 8 },
    },
    {
      id: 'lucky_random_item',
      title: 'Free Random Item!',
      description: 'You received a free mode item (or +6 coins if bag is full)!',
      icon: '🎁',
      weight: 20,
      effect: { kind: 'grantRandomItem' },
    },
    {
      id: 'lucky_coins_12',
      title: '+12 Jackpot Coins!',
      description: 'Huge lucky jackpot! +12 coins added to your stash.',
      icon: '💎',
      weight: 10,
      effect: { kind: 'coins', amount: 12 },
    },
    {
      id: 'lucky_nudge_2',
      title: 'Lucky Nudge (+2)!',
      description: 'A lucky breeze pushes you forward 2 spaces!',
      icon: '💨',
      weight: 5,
      effect: { kind: 'move', delta: 2 },
    },
  ],

  unlucky: [
    {
      id: 'unlucky_coins_4',
      title: 'Lost 4 Coins!',
      description: 'A sneaky trap shakes 4 coins out of your pocket.',
      icon: '💸',
      weight: 40,
      effect: { kind: 'coins', amount: -4 },
    },
    {
      id: 'unlucky_coins_6',
      title: 'Lost 6 Coins!',
      description: 'Oof! 6 coins tumble off the board.',
      icon: '💸',
      weight: 25,
      effect: { kind: 'coins', amount: -6 },
    },
    {
      id: 'unlucky_lose_item',
      title: 'Item Snatched!',
      description: 'Lose 1 random item (or 3 coins if your bag is empty).',
      icon: '🎒',
      weight: 20,
      effect: { kind: 'loseItem', fallbackCoins: -3 },
    },
    {
      id: 'unlucky_move_back',
      title: 'Slip Back 2 Spaces!',
      description: 'You stumble backward 2 tiles.',
      icon: '⬅️',
      weight: 15,
      effect: { kind: 'move', delta: -2 },
    },
  ],

  event: [
    {
      id: 'event_coin_shower',
      title: 'Coin Shower!',
      description: 'Spinning gold coins rain across the 3D board! Collect them as you move!',
      icon: '🌧️🪙',
      weight: 45,
      effect: { kind: 'coinShower', count: 9, value: 3 },
    },
    {
      id: 'event_flip_board',
      title: 'Board Flip!',
      description:
        'Snakes and Ladders swap roles for the next round! (Party windfall in Ludo!)',
      icon: '🔄',
      weight: 30,
      effect: { kind: 'toggleFlipBoard', rounds: 1 },
    },
    {
      id: 'event_tailwind',
      title: 'Party Tailwind!',
      description: 'A lucky gust carries you forward 3 spaces!',
      icon: '💨',
      weight: 25,
      effect: { kind: 'move', delta: 3 },
    },
  ],

  bowser: [
    {
      id: 'bowser_lose_10',
      title: 'Chaos Tax (-10 Coins)',
      description: 'Chaos erupts and demands 10 coins!',
      icon: '🔥💸',
      weight: 35,
      effect: { kind: 'coins', amount: -10 },
    },
    {
      id: 'bowser_revolution',
      title: 'Chaos Split!',
      description: 'Everyone pools their coins and splits them equally!',
      icon: '⚖️🔥',
      weight: 25,
      effect: { kind: 'bowserRevolution' },
    },
    {
      id: 'bowser_charity',
      title: 'Chaos Charity!',
      description: 'Give 5 coins to the player currently in last place.',
      icon: '🎁🔥',
      weight: 20,
      effect: { kind: 'giveToLastPlace', amount: 5 },
    },
    {
      id: 'bowser_burn_item',
      title: 'Chaos Burns an Item!',
      description: 'Lose 1 random item (or 5 coins if you have none).',
      icon: '🔥🎒',
      weight: 20,
      effect: { kind: 'loseItem', fallbackCoins: -5 },
    },
  ],
}

export function pickWeightedOutcome(spaceType, rng = Math.random) {
  const table = SPECIAL_OUTCOMES[spaceType]
  if (!table || table.length === 0) return null

  const totalWeight = table.reduce((sum, entry) => sum + entry.weight, 0)
  let roll = rng() * totalWeight

  for (const entry of table) {
    roll -= entry.weight
    if (roll <= 0) {
      return entry
    }
  }

  return table[table.length - 1]
}
