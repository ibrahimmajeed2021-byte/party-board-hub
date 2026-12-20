export const CPU_DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: 'Easy',
    turnDelayMs: 850,
    modalDelayMs: 1450,
    itemUseChance: 0.4,
    shopBuyChance: 0.45,
    smartTargetChance: 0.25,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    turnDelayMs: 720,
    modalDelayMs: 1300,
    itemUseChance: 0.7,
    shopBuyChance: 0.75,
    smartTargetChance: 0.7,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    turnDelayMs: 600,
    modalDelayMs: 1150,
    itemUseChance: 0.92,
    shopBuyChance: 0.9,
    smartTargetChance: 0.95,
  },
}

export function getCpuProfile(difficulty) {
  return CPU_DIFFICULTIES[difficulty] || CPU_DIFFICULTIES.normal
}

export function getCpuTurnDelay(difficulty) {
  return getCpuProfile(difficulty).turnDelayMs
}

export function getCpuModalDelay(difficulty) {
  return getCpuProfile(difficulty).modalDelayMs
}

export function chooseCpuTarget(actor, allPlayers, difficulty, purpose = 'harm') {
  const opponents = allPlayers.filter((p) => p.id !== actor.id)
  if (opponents.length === 0) return null

  const profile = getCpuProfile(difficulty)
  const useSmart = Math.random() < profile.smartTargetChance

  if (!useSmart) {
    return opponents[Math.floor(Math.random() * opponents.length)]
  }

  if (purpose === 'harm' || purpose === 'swap') {
    const sorted = [...opponents].sort((a, b) => {
      if (b.position !== a.position) return b.position - a.position
      return b.coins - a.coins
    })
    return sorted[0]
  }

  if (purpose === 'help') {
    const sorted = [...opponents].sort((a, b) => {
      if (a.position !== b.position) return a.position - b.position
      return a.coins - b.coins
    })
    return sorted[0]
  }

  return opponents[0]
}

export function chooseCpuCustomRoll(player, difficulty, boardContext = {}) {
  const { goalTile = 64, ladders = [], snakes = [] } = boardContext
  const profile = getCpuProfile(difficulty)

  if (difficulty === 'easy' && Math.random() > profile.smartTargetChance) {
    return Math.floor(Math.random() * 6) + 1
  }

  let bestRoll = 6
  let bestScore = -Infinity

  for (let roll = 1; roll <= 6; roll += 1) {
    const landing = Math.min(goalTile, player.position + roll)
    let score = roll * 2

    if (landing >= goalTile) {
      score += 1000
    }

    const ladder = ladders.find((l) => l.from === landing)
    if (ladder) {
      score += (ladder.to - landing) * 12 + 40
    }

    const snake = snakes.find((s) => s.from === landing)
    if (snake && !player.items?.includes('snakeShield')) {
      score -= (landing - snake.to) * 14 + 50
    }

    if (score > bestScore) {
      bestScore = score
      bestRoll = roll
    }
  }

  if (difficulty === 'normal' && Math.random() > profile.smartTargetChance) {
    return Math.min(6, Math.max(1, goalTile - player.position))
  }

  return bestRoll
}

export function chooseCpuItem(player, allPlayers, difficulty, boardContext = {}) {
  const inventory = player.items || []
  if (inventory.length === 0) return null

  const profile = getCpuProfile(difficulty)
  if (Math.random() > profile.itemUseChance) return null

  const { goalTile = 64, ladders = [] } = boardContext
  const distanceToGoal = goalTile - player.position

  // Custom Dice: win immediately or grab a ladder / dodge a snake
  if (inventory.includes('customDice')) {
    const optimal = chooseCpuCustomRoll(player, difficulty, boardContext)
    const landing = Math.min(goalTile, player.position + optimal)
    const hitsLadder = ladders.some((l) => l.from === landing)
    if (distanceToGoal <= 6 || hitsLadder || difficulty === 'hard') {
      return { itemId: 'customDice', customRoll: optimal }
    }
  }

  // Swap Pipe: only if an opponent is meaningfully ahead
  if (inventory.includes('swapPipe')) {
    const target = chooseCpuTarget(player, allPlayers, difficulty, 'swap')
    if (target && target.position > player.position + 5) {
      return { itemId: 'swapPipe', targetId: target.id }
    }
  }

  // Cursed Dice on leader (prefer uncursed target)
  if (inventory.includes('cursedDice')) {
    const uncursed = allPlayers.filter((p) => p.id !== player.id && !p.cursed)
    const target = chooseCpuTarget(
      player,
      uncursed.length > 0 ? [player, ...uncursed] : allPlayers,
      difficulty,
      'harm',
    )
    if (target) {
      return { itemId: 'cursedDice', targetId: target.id }
    }
  }

  // Coin Magnet: steal from richest opponent
  if (inventory.includes('coinMagnet')) {
    const rich = allPlayers
      .filter((p) => p.id !== player.id && p.coins >= 3)
      .sort((a, b) => b.coins - a.coins)
    if (rich.length > 0) {
      const target =
        difficulty === 'easy'
          ? rich[Math.floor(Math.random() * rich.length)]
          : rich[0]
      return { itemId: 'coinMagnet', targetId: target.id }
    }
  }

  // Golden Boot: activate for 2x coin bonus this turn
  if (inventory.includes('goldenBoot') && !player.goldenBoot) {
    return { itemId: 'goldenBoot' }
  }

  // Ladder Boost: arm before rolling
  if (inventory.includes('ladderBoost') && !player.ladderBoost) {
    return { itemId: 'ladderBoost' }
  }

  // Board Flipper: use if behind or on hard difficulty
  if (inventory.includes('boardFlipper') && distanceToGoal > 12) {
    return { itemId: 'boardFlipper' }
  }

  // Triple / Double Dice when far from goal
  if (inventory.includes('tripleDice') && distanceToGoal > 10) {
    return { itemId: 'tripleDice' }
  }

  if (inventory.includes('doubleDice') && distanceToGoal > 5) {
    return { itemId: 'doubleDice' }
  }

  // Easy AI may still fire an active dice item
  if (difficulty === 'easy') {
    const usable = inventory.find((id) => id === 'doubleDice' || id === 'tripleDice')
    if (usable) return { itemId: usable }
  }

  // Note: snakeShield is passive (triggers automatically on landing on a snake)
  return null
}

export function chooseCpuShopPurchase(
  player,
  allPlayers,
  availableItems,
  difficulty,
  boardContext = {},
) {
  const affordable = availableItems.filter((item) => item.price <= player.coins)
  if (affordable.length === 0) return null

  const profile = getCpuProfile(difficulty)
  if (Math.random() > profile.shopBuyChance) return null

  if (difficulty === 'easy') {
    return affordable[Math.floor(Math.random() * affordable.length)]
  }

  const { goalTile = 64 } = boardContext
  const leader = [...allPlayers].sort((a, b) => b.position - a.position)[0]
  const behindLeader = leader ? leader.position - player.position : 0
  const distanceToGoal = goalTile - player.position

  const scored = affordable.map((item) => {
    let score = 10
    if (item.id === 'customDice') {
      score = distanceToGoal <= 16 ? 45 : 28
    } else if (item.id === 'swapPipe') {
      score = behindLeader >= 8 ? 48 : 8
    } else if (item.id === 'tripleDice') {
      score = distanceToGoal > 14 ? 36 : 12
    } else if (item.id === 'doubleDice') {
      score = distanceToGoal > 8 ? 30 : 14
    } else if (item.id === 'snakeShield') {
      score = player.items?.includes('snakeShield') ? 4 : 26
    } else if (item.id === 'cursedDice') {
      score = leader && leader.id !== player.id && leader.position > 35 ? 34 : 20
    } else if (item.id === 'coinMagnet') {
      const maxOppCoins = Math.max(
        0,
        ...allPlayers.filter((p) => p.id !== player.id).map((p) => p.coins),
      )
      score = maxOppCoins >= 5 ? 32 : 12
    } else if (item.id === 'goldenBoot') {
      score = 24
    } else if (item.id === 'ladderBoost') {
      score = distanceToGoal > 12 ? 28 : 10
    } else if (item.id === 'boardFlipper') {
      score = behindLeader >= 6 ? 30 : 14
    }

    if (difficulty === 'normal') {
      score += Math.random() * 14
    }
    return { item, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.item || null
}

/* ===== Ludo CPU AI Helpers ===== */

export function chooseLudoCpuMove(
  player,
  legalMoves,
  allPlayers,
  difficulty,
  helpers,
) {
  if (!legalMoves || legalMoves.length === 0) return null
  if (legalMoves.length === 1) return legalMoves[0]

  const profile = getCpuProfile(difficulty)
  if (difficulty === 'easy' && Math.random() > profile.smartTargetChance) {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)]
  }

  const {
    getTrackIndexForProgress,
    safeTrackIndices,
    finishProgress = 56,
    homeColumnStart = 51,
  } = helpers

  const opponents = allPlayers.filter((p) => p.id !== player.id)

  const scored = legalMoves.map((move) => {
    let score = move.to * 1.4

    // Reaching exact center Finish
    if (move.to === finishProgress) {
      score += 140
    }

    // Leaving Home Yard
    if (move.isExit) {
      score += 85
    }

    // Entering private Home Column
    if (move.from < homeColumnStart && move.to >= homeColumnStart) {
      score += 60
    }

    // Capture check on outer track
    const destTrack = getTrackIndexForProgress(player.seat, move.to)
    if (destTrack !== null && !safeTrackIndices.has(destTrack)) {
      const canCapture = opponents.some((opp) =>
        opp.tokens.some(
          (prog) =>
            prog >= 0 &&
            prog < homeColumnStart &&
            getTrackIndexForProgress(opp.seat, prog) === destTrack,
        ),
      )
      if (canCapture) {
        score += difficulty === 'hard' ? 165 : 115
      }
    }

    // Landing on a Safe Star
    if (destTrack !== null && safeTrackIndices.has(destTrack)) {
      score += difficulty === 'hard' ? 42 : 20
    }

    if (difficulty === 'normal') {
      score += Math.random() * 18
    }

    return { move, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0].move
}

export function chooseLudoCpuItem(player, allPlayers, difficulty) {
  const inventory = player.items || []
  if (inventory.length === 0) return null

  const profile = getCpuProfile(difficulty)
  if (Math.random() > profile.itemUseChance) return null

  const hasInYard = player.tokens.some((t) => t === -1)
  const yardCount = player.tokens.filter((t) => t === -1).length
  const activeTokens = player.tokens.filter((t) => t >= 0 && t < 56)
  const exposedTokens = player.tokens.filter((t) => t >= 0 && t < 51)

  // Double Exit: arm when 2+ tokens are still in yard
  if (inventory.includes('doubleExit') && yardCount >= 2 && !player.doubleExit) {
    return { itemId: 'doubleExit' }
  }

  // Safe Shield: protect exposed outer-track tokens
  if (
    inventory.includes('safeShield') &&
    exposedTokens.length > 0 &&
    !(player.safeShieldRounds > 0)
  ) {
    return { itemId: 'safeShield' }
  }

  // Coin Magnet: steal from richest opponent
  if (inventory.includes('coinMagnet')) {
    const rich = allPlayers
      .filter((p) => p.id !== player.id && p.coins >= 3)
      .sort((a, b) => b.coins - a.coins)
    if (rich.length > 0) {
      const target =
        difficulty === 'easy'
          ? rich[Math.floor(Math.random() * rich.length)]
          : rich[0]
      return { itemId: 'coinMagnet', targetId: target.id }
    }
  }

  // Golden Boot: double next coin gain this turn
  if (inventory.includes('goldenBoot') && !player.goldenBoot) {
    return { itemId: 'goldenBoot' }
  }

  // Lucky Six: great when tokens are in yard or for chasing bonus rolls
  if (inventory.includes('luckySix') && (hasInYard || difficulty === 'hard')) {
    return { itemId: 'luckySix' }
  }

  // Custom Dice: pick exact finish or 6 to exit yard
  if (inventory.includes('customDice')) {
    const nearFinish = activeTokens.find((t) => 56 - t >= 1 && 56 - t <= 6)
    if (nearFinish !== undefined) {
      return { itemId: 'customDice', customRoll: 56 - nearFinish }
    }
    if (hasInYard) {
      return { itemId: 'customDice', customRoll: 6 }
    }
    if (difficulty === 'hard') {
      return { itemId: 'customDice', customRoll: 6 }
    }
  }

  // Jinx Token: knock back leader's furthest active token
  if (inventory.includes('jinxToken')) {
    const opponentsWithActive = allPlayers.filter(
      (p) => p.id !== player.id && p.tokens.some((t) => t >= 0 && t < 51),
    )
    if (opponentsWithActive.length > 0) {
      const sorted = [...opponentsWithActive].sort((a, b) => {
        const aMax = Math.max(...a.tokens.filter((t) => t < 51), -1)
        const bMax = Math.max(...b.tokens.filter((t) => t < 51), -1)
        return bMax - aMax
      })
      const target =
        Math.random() < profile.smartTargetChance
          ? sorted[0]
          : opponentsWithActive[
              Math.floor(Math.random() * opponentsWithActive.length)
            ]
      return { itemId: 'jinxToken', targetId: target.id }
    }
  }

  // Cursed Dice on leader
  if (inventory.includes('cursedDice')) {
    const opponents = allPlayers.filter((p) => p.id !== player.id && !p.cursed)
    if (opponents.length > 0) {
      const target = chooseCpuTarget(
        player,
        [player, ...opponents],
        difficulty,
        'harm',
      )
      if (target) return { itemId: 'cursedDice', targetId: target.id }
    }
  }

  // Double / Triple Dice when active tokens exist on track
  if (activeTokens.length > 0) {
    if (inventory.includes('tripleDice')) return { itemId: 'tripleDice' }
    if (inventory.includes('doubleDice')) return { itemId: 'doubleDice' }
  }

  return null
}

export function chooseLudoCpuShopPurchase(
  player,
  allPlayers,
  availableItems,
  difficulty,
) {
  const affordable = availableItems.filter((item) => item.price <= player.coins)
  if (affordable.length === 0) return null

  const profile = getCpuProfile(difficulty)
  if (Math.random() > profile.shopBuyChance) return null

  if (difficulty === 'easy') {
    return affordable[Math.floor(Math.random() * affordable.length)]
  }

  const hasInYard = player.tokens.some((t) => t === -1)
  const yardCount = player.tokens.filter((t) => t === -1).length
  const exposedCount = player.tokens.filter((t) => t >= 0 && t < 51).length
  const scored = affordable.map((item) => {
    let score = 12
    if (item.id === 'luckySix') score = hasInYard ? 46 : 26
    else if (item.id === 'customDice') score = 40
    else if (item.id === 'doubleExit') score = yardCount >= 2 ? 38 : 10
    else if (item.id === 'safeShield') score = exposedCount > 0 ? 35 : 14
    else if (item.id === 'coinMagnet') score = 30
    else if (item.id === 'goldenBoot') score = 25
    else if (item.id === 'jinxToken') score = 32
    else if (item.id === 'doubleDice') score = 28
    else if (item.id === 'tripleDice') score = 25
    else if (item.id === 'cursedDice') score = 24
    if (difficulty === 'normal') score += Math.random() * 14
    return { item, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.item || null
}
