import { EXPRESS_LIFT_COST } from './skylineSpire.js'

// Search the current graph, respecting the tide, surge and the player's purse.
// The route is a preview. Future pickups, purchases and dice are not predicted.
export function pathToStar(board, start, star, state, coins) {
  const queue = [[start]]
  const visited = new Set([start])
  for (const path of queue) {
    const here = path.at(-1)
    if (here === star) return path
    for (const id of board.getNextOptions(here, state)) {
      if (visited.has(id)) continue
      if (board.nodeMap[here].isExpressLift && id === 18 && coins < EXPRESS_LIFT_COST) continue
      visited.add(id)
      queue.push([...path, id])
    }
  }
  return []
}

export function previewBranch(board, id, moves, state, star) {
  let tile = board.nodeMap[id]
  for (let i = 1; i < moves; i++) {
    if (tile.id === star) return 'Pass the star'
    const options = board.getNextOptions(tile.id, state)
    if (options.length !== 1) return 'Another fork'
    tile = board.nodeMap[options[0]]
  }
  if (tile.id === star) return 'Star stop'
  const labels = {
    blue: 'Gain coins',
    red: 'Lose coins',
    vs: 'Battle',
    event: 'Board event',
    bowser: 'Chaos',
    lucky: 'Lucky',
    unlucky: 'Unlucky',
    shop: 'Shop',
    phantom: 'Phantom',
    item: 'Item',
    start: 'Start',
    chanceTime: 'Chance',
  }
  return labels[tile.type] || board.getZoneLabel(tile.id)
}
