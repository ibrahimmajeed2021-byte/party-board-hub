import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PARTY_BOARDS as boards,
  determinePartyMatchup,
} from '../src/modes/party/boards/index.js'
import { pathToStar, previewBranch } from '../src/modes/party/boards/guide.js'

for (const board of Object.values(boards)) {
  for (const state of [{ tide: 'low' }, { tide: 'high', powerSurgeRounds: 1 }]) {
    test(board.name + ' routes at ' + state.tide + ' tide', () => {
      for (const from of board.nodes) {
        for (const id of board.getNextOptions(from.id, state)) {
          assert.ok(board.nodeMap[id], 'unknown destination ' + id)
          for (const count of [1, 5, 10]) assert.ok(previewBranch(board, id, count, state, 6))
        }
        for (const goal of board.nodes) {
          const path = pathToStar(board, from.id, goal.id, state, 20)
          const span = board.shortestDistance(from.id, goal.id, state)
          assert.equal(path.length ? path.length - 1 : 99, span)
          if (state.tide === 'high' && goal.zone === 'shoal') continue
          assert.ok(path.length, from.id + ' cannot reach ' + goal.id)
          assert.ok(pathToStar(board, from.id, goal.id, state, 0).length)
        }
      }
    })
  }
}
test('Lift fee, surge and tide gates', () => {
  assert.equal(pathToStar(boards.skylineSpire, 3, 18, {}, 4)[1], 4)
  assert.equal(pathToStar(boards.skylineSpire, 3, 18, {}, 5)[1], 18)
  assert.equal(pathToStar(boards.skylineSpire, 16, 25, { powerSurgeRounds: 1 }, 0)[1], 25)
  assert.deepEqual(pathToStar(boards.tidepoolAtoll, 2, 21, { tide: 'high' }, 10), [])
  assert.equal(previewBranch(boards.gildedExpress, 25, 1, {}, 12), 'Battle')
})
test('Only four seats form 2v2 and 1v3 teams', () => {
  for (const size of [2, 3, 4]) {
    for (let i = 0; i <= size; i++) {
      const group = Array.from({ length: size }, (_, j) => ({
        alignment: j < i ? 'bad' : 'good',
      }))
      assert.equal(
        determinePartyMatchup(group).category,
        size !== 4 || !i || i === size ? 'ffa' : i === 2 ? '2v2' : '1v3',
      )
    }
  }
})
