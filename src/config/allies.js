export const PARTY_ALLIES = {
  dash: {
    id: 'dash',
    name: 'Dash',
    color: '#F59E0B',
    accent: '#FEF3C7',
    perkShort: '+2 spaces every roll',
    description: 'Adds +2 bonus spaces to every dice roll and doubles board actions!',
  },
  penny: {
    id: 'penny',
    name: 'Penny',
    color: '#10B981',
    accent: '#D1FAE5',
    perkShort: '50% off Item Shops',
    description: 'Cuts all Item Shop prices in half and doubles board actions!',
  },
  spark: {
    id: 'spark',
    name: 'Spark',
    color: '#06B6D4',
    accent: '#CFFAFE',
    perkShort: '+3 coins each turn start',
    description: 'Grants +3 bonus coins at the start of every turn and doubles board actions!',
  },
  vex: {
    id: 'vex',
    name: 'Vex',
    color: '#8B5CF6',
    accent: '#EDE9FE',
    perkShort: 'Steal 3 coins on pass',
    description: 'Steals 3 coins from any rival you pass on the board and doubles board actions!',
  },
}

export const PARTY_ALLY_LIST = Object.values(PARTY_ALLIES)
export const ALLY_DURATION_TURNS = 3

export function getAllyConfig(allyId) {
  return allyId ? PARTY_ALLIES[allyId] || null : null
}

export function pickRandomAlly(excludeId = null) {
  const pool = PARTY_ALLY_LIST.filter((a) => a.id !== excludeId)
  const list = pool.length > 0 ? pool : PARTY_ALLY_LIST
  return list[Math.floor(Math.random() * list.length)]
}
