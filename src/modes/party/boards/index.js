import {
  determinePartyMatchup,
  EXPRESS_LIFT_COST,
  getAlignmentForSpaceType,
  getNextOptionsForNode as getSkylineNextOptions,
  pickNextStarNode as pickSkylineStar,
  shortestDistanceToNode as skylineShortestDist,
  SKYLINE_NODE_MAP,
  SKYLINE_SPIRE_NODES,
  STAR_COST,
} from './skylineSpire.js'
import {
  DISCOUNTED_STAR_COST,
  getNextOptionsForNode as getTidepoolNextOptions,
  getZoneLabel as getTidepoolZoneLabel,
  pickNextStarNode as pickTidepoolStar,
  shortestDistanceToNode as tidepoolShortestDist,
  TIDEPOOL_ATOLL_NODES,
  TIDEPOOL_NODE_MAP,
} from './tidepoolAtoll.js'
import {
  getCabooseKnockbackNode,
  getCarLabel,
  getNextOptionsForNode as getGildedNextOptions,
  GILDED_EXPRESS_NODES,
  GILDED_NODE_MAP,
  pickNextStarNode as pickGildedStar,
  shiftNodeByCar,
  shortestDistanceToNode as gildedShortestDist,
} from './gildedExpress.js'

export {
  determinePartyMatchup,
  DISCOUNTED_STAR_COST,
  EXPRESS_LIFT_COST,
  getAlignmentForSpaceType,
  getCabooseKnockbackNode,
  shiftNodeByCar,
  STAR_COST,
}

export const PARTY_BOARDS = {
  skylineSpire: {
    id: 'skylineSpire',
    name: 'Skyline Spire',
    tagline: '2-tier neon plaza with Express Lift & Power Surge',
    nodes: SKYLINE_SPIRE_NODES,
    nodeMap: SKYLINE_NODE_MAP,
    getNextOptions: (nodeId, gimmick) =>
      getSkylineNextOptions(nodeId, Boolean(gimmick?.powerSurgeRounds > 0)),
    pickNextStarNode: pickSkylineStar,
    shortestDistance: (fromId, toId, gimmick) =>
      skylineShortestDist(fromId, toId, Boolean(gimmick?.powerSurgeRounds > 0)),
    getZoneLabel: (nodeId) =>
      SKYLINE_NODE_MAP[nodeId]?.tier === 'upper' ? 'Upper Deck' : 'Lower Plaza',
    getShortZone: (nodeId) =>
      SKYLINE_NODE_MAP[nodeId]?.tier === 'upper' ? 'Roof' : 'Plaza',
  },
  tidepoolAtoll: {
    id: 'tidepoolAtoll',
    name: 'Tidepool Atoll',
    tagline: 'Coral island with High/Low Tide lagoon shortcuts',
    nodes: TIDEPOOL_ATOLL_NODES,
    nodeMap: TIDEPOOL_NODE_MAP,
    getNextOptions: (nodeId, gimmick) => getTidepoolNextOptions(nodeId, gimmick),
    pickNextStarNode: pickTidepoolStar,
    shortestDistance: (fromId, toId, gimmick) =>
      tidepoolShortestDist(fromId, toId, gimmick),
    getZoneLabel: (nodeId) => getTidepoolZoneLabel(nodeId),
    getShortZone: (nodeId) =>
      TIDEPOOL_NODE_MAP[nodeId]?.zone === 'shoal' ? 'Shoal' : 'Pier',
  },
  gildedExpress: {
    id: 'gildedExpress',
    name: 'Gilded Express',
    tagline: '3-car luxury sky-train racing to the Locomotive Star',
    nodes: GILDED_EXPRESS_NODES,
    nodeMap: GILDED_NODE_MAP,
    getNextOptions: (nodeId) => getGildedNextOptions(nodeId),
    pickNextStarNode: pickGildedStar,
    shortestDistance: (fromId, toId) => gildedShortestDist(fromId, toId),
    getZoneLabel: (nodeId) => getCarLabel(nodeId),
    getShortZone: (nodeId) => {
      const car = GILDED_NODE_MAP[nodeId]?.car
      if (car === 'engine') return 'Engine'
      if (car === 'lounge') return 'Lounge'
      return 'Caboose'
    },
  },
}

export function getPartyBoard(boardId) {
  return PARTY_BOARDS[boardId] || PARTY_BOARDS.skylineSpire
}
