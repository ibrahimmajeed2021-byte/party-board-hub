import { pathToStar, previewBranch } from './boards/guide'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ChanceTimeModal from '../../components/ChanceTimeModal'
import DiceOverlay from '../../components/DiceOverlay'
import DuelModal from '../../components/DuelModal'
import FullscreenButton from '../../components/FullscreenButton'
import {
  CameraIcon,
  CoinIcon,
  CrownIcon,
  DiceIcon,
  DuelIcon,
  ItemIcon,
  PhantomIcon,
  ShopIcon,
  StarIcon,
  TrophyIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from '../../components/Icons'
import ItemMinigameModal from '../../components/ItemMinigameModal'
import MinigameHost from '../../components/MinigameHost'
import RouletteWheelModal from '../../components/RouletteWheelModal'
import ShopModal from '../../components/ShopModal'
import SpaceEventModal from '../../components/SpaceEventModal'
import {
  ALLY_DURATION_TURNS,
  pickRandomAlly,
} from '../../config/allies'
import {
  evaluateBonusStarAwards,
  getBonusStarDef,
  pickRandomBonusStarIds,
} from '../../config/bonusStars'
import {
  getShopItemsForMode,
  MAX_ITEMS_PER_PLAYER,
  pickRandomModeItem,
  SHOP_ITEMS,
  SPACE_COINS,
  STARTING_COINS,
} from '../../config/economy'
import { pickWeightedOutcome } from '../../config/spaces'
import { getCpuTurnDelay } from '../../engine/cpuAI'
import {
  coinGain,
  coinLose,
  isMuted,
  itemUse,
  ladderClimb,
  snakeSlide,
  specialSpace,
  stepHop,
  toggleMuted,
} from '../../engine/sound'
import {
  determinePartyMatchup,
  DISCOUNTED_STAR_COST,
  EXPRESS_LIFT_COST,
  getAlignmentForSpaceType,
  getCabooseKnockbackNode,
  getPartyBoard,
  shiftNodeByCar,
  STAR_COST,
} from './boards'
import PartyBoard3D from './PartyBoard3D'

const CAMERA_STORAGE_KEY = 'pbh_camera_mode'

const SPACE_LANDING_LABELS = {
  item: { title: 'ITEM SPACE!', color: '#06B6D4' },
  lucky: { title: 'LUCKY SPACE!', color: '#10B981' },
  unlucky: { title: 'UNLUCKY SPACE!', color: '#F59E0B' },
  event: { title: 'EVENT SPACE!', color: '#8B5CF6' },
  bowser: { title: 'CHAOS SPACE!', color: '#EF4444' },
  vs: { title: 'VS SPACE!', color: '#F97316' },
  chanceTime: { title: 'CHANCE TIME!', color: '#EC4899' },
  phantom: { title: 'PHANTOM BOOTH!', color: '#7C3AED' },
}

const HOMESTRETCH_TWISTS = [
  {
    id: 'doubleSpaces',
    title: 'Double Spaces!',
    badge: 'Permanent',
    description: 'All Blue spaces pay +6 coins and Red spaces take -6 coins for the rest of the match!',
  },
  {
    id: 'coinShower',
    title: 'Coin Shower!',
    badge: '9 Gold Coins',
    description: 'Scatters 9 spinning 3D gold coins across the board for everyone to grab!',
  },
  {
    id: 'starSale',
    title: 'Star Sale!',
    badge: '15 Coins',
    description: `Drops the Star Pedestal cost from ${STAR_COST} to ${DISCOUNTED_STAR_COST} coins for 1 full round!`,
  },
]

const BOARD_GUIDE_SLIDES = {
  skylineSpire: [
    {
      badge: 'Goal',
      title: `Hunt the Golden Star (${STAR_COST} Coins)`,
      body: 'Race across the Lower Plaza and Upper Rooftop to reach the Star Pedestal. Trade 20 coins for a Golden Star — most Stars wins!',
    },
    {
      badge: 'Board Gimmick',
      title: `Express Lift (${EXPRESS_LIFT_COST} Coins)`,
      body: 'At Tile 3 on the Lower Plaza, pay 5 coins to ride the Express Lift straight up to the Upper Rooftop deck and cut your trip in half!',
    },
    {
      badge: 'Event Spaces',
      title: 'Power Surge Bridge & Coin Shower',
      body: 'Land on Event Spaces to open the Golden Skybridge shortcut (Plaza 16 → Rooftop 25) for 1 round or drop 9 bonus coins across the board!',
    },
  ],
  tidepoolAtoll: [
    {
      badge: 'Goal',
      title: `Hunt the Golden Star (${STAR_COST} Coins)`,
      body: 'Loop the sunny boardwalk and coral shoals, collect coins, and buy Golden Stars at the Star Pedestal to take the crown!',
    },
    {
      badge: 'Board Gimmick',
      title: 'High & Low Tide Shortcuts',
      body: 'The tide flips every 2 turns! At Low Tide, central Lagoon Shoal shortcuts open up — at High Tide, the shoals flood and only the outer boardwalk stays open.',
    },
    {
      badge: 'Event Spaces',
      title: `Wave Wash & ${DISCOUNTED_STAR_COST}-Coin Stars`,
      body: 'Event Spaces trigger a Wave Wash that flips the tide immediately AND discounts the Star Pedestal to 15 coins for 1 round!',
    },
  ],
  gildedExpress: [
    {
      badge: 'Goal',
      title: `Hunt the Golden Star (${STAR_COST} Coins)`,
      body: 'Sprint from the Caboose through the Lounge to the Locomotive Nose to claim Golden Stars before the final turn!',
    },
    {
      badge: 'Board Gimmick',
      title: 'Ticket Check Bonus & Bump',
      body: 'Event Spaces can trigger a Ticket Check: Engine Car passengers earn +8 coins, while Caboose stowaways get bumped back 2 tiles!',
    },
    {
      badge: 'Event Spaces',
      title: 'Car Shift Express',
      body: 'Watch out for Car Shift! The conductor uncouples the train and shifts every passenger forward or backward a whole car!',
    },
  ],
}

const BOARD_EVENT_OUTCOMES = {
  skylineSpire: [
    {
      id: 'event_power_surge',
      title: 'POWER SURGE!',
      description:
        'The golden Skybridge shortcut (Plaza 16 → Rooftop 25) is unlocked for 1 round!',
    },
    {
      id: 'event_coin_shower',
      title: 'COIN SHOWER!',
      description:
        '9 spinning gold coins are dropping across Skyline Spire! Collect them as you move.',
    },
  ],
  tidepoolAtoll: [
    {
      id: 'event_wave_wash',
      title: 'WAVE WASH!',
      description:
        'The Tide flips immediately AND the Star Pedestal drops to 15 coins for 1 round!',
    },
    {
      id: 'event_coin_shower',
      title: 'SHOAL TREASURE!',
      description:
        '9 spinning gold coins wash up across the Tidepool Atoll shoals!',
    },
  ],
  gildedExpress: [
    {
      id: 'event_ticket_check',
      title: 'TICKET CHECK!',
      description:
        'Engine Car passengers earn +8 coins! Caboose stowaways get bumped back 2 tiles!',
    },
    {
      id: 'event_car_shift',
      title: 'CAR SHIFT!',
      description:
        'The conductor uncouples the train! Passengers shift cars, shaking up the race to the Star!',
    },
  ],
}

function loadCameraMode() {
  try {
    const saved = window.localStorage.getItem(CAMERA_STORAGE_KEY)
    return saved === 'overview' ? 'overview' : 'follow'
  } catch {
    return 'follow'
  }
}

const PRO_DRAFT_ITEMS = ['doubleDice', 'turboShroom', 'warpBox', 'cursedDice']

function createInitialShopStock() {
  const stock = {}
  for (const item of getShopItemsForMode('party', { isHomestretch: true })) {
    stock[item.id] = item.homestretchOnly ? 1 : 2
  }
  return stock
}

function createInitialPlayers(configs) {
  return configs.map((cfg) => ({
    ...cfg,
    nodeId: 0,
    coins: STARTING_COINS,
    stars: 0,
    items: [],
    cursed: false,
    goldenBoot: false,
    turboBoost: false,
    ally: null,
    alignment: 'good',
    stats: {
      maxCoins: STARTING_COINS,
      minigameWins: 0,
      eventSpaces: 0,
      itemsUsed: 0,
      spacesMoved: 0,
      misfortuneSpaces: 0,
      itemsBought: 0,
      chaosSpaces: 0,
    },
  }))
}

function createInitialGimmickState() {
  return {
    powerSurgeRounds: 0,
    tide: 'low', // 'low' | 'high'
    starDiscountRounds: 0,
    carShiftCount: 0,
  }
}

function groupOwnedItems(itemIds) {
  const map = new Map()
  for (const id of itemIds || []) {
    map.set(id, (map.get(id) || 0) + 1)
  }
  return Array.from(map.entries()).map(([id, count]) => ({
    id,
    count,
    item: SHOP_ITEMS[id],
  }))
}

function rankPartyPlayers(players) {
  return [...players].sort((a, b) => {
    if (b.stars !== a.stars) return b.stars - a.stars
    return b.coins - a.coins
  })
}

function choosePartyCpuItem(player, allPlayers, board, starNodeId, gimmick) {
  if (!player.items || player.items.length === 0) return null
  const diff = player.difficulty || 'normal'
  const useChance = diff === 'hard' ? 0.85 : diff === 'normal' ? 0.55 : 0.3
  if (Math.random() > useChance) return null

  const distToStar = board.shortestDistance(player.nodeId, starNodeId, gimmick)

  if (player.items.includes('goldenPipe') && distToStar > 3) {
    return { itemId: 'goldenPipe' }
  }
  if (player.items.includes('turboShroom') && !player.turboBoost && distToStar >= 5) {
    return { itemId: 'turboShroom' }
  }
  if (player.items.includes('starWhistle') && distToStar >= 9) {
    return { itemId: 'starWhistle' }
  }
  if (player.items.includes('swapMirror') && distToStar >= 8) {
    const closer = allPlayers
      .filter((p) => p.id !== player.id)
      .sort(
        (a, b) =>
          board.shortestDistance(a.nodeId, starNodeId, gimmick) -
          board.shortestDistance(b.nodeId, starNodeId, gimmick),
      )[0]
    if (closer && board.shortestDistance(closer.nodeId, starNodeId, gimmick) + 3 < distToStar) {
      return { itemId: 'swapMirror', targetId: closer.id }
    }
  }
  if (player.items.includes('plunderChest')) {
    const withItems = allPlayers.filter(
      (p) => p.id !== player.id && (p.items?.length || 0) > 0,
    )
    if (withItems.length > 0) {
      return { itemId: 'plunderChest', targetId: withItems[0].id }
    }
  }
  if (player.items.includes('duelGlove') && player.coins >= 5) {
    const richRival = allPlayers
      .filter((p) => p.id !== player.id && p.coins >= 5)
      .sort((a, b) => b.coins - a.coins)[0]
    if (richRival) {
      return { itemId: 'duelGlove', targetId: richRival.id }
    }
  }
  if (player.items.includes('warpBox') && distToStar >= 10) {
    return { itemId: 'warpBox' }
  }
  if (player.items.includes('customDice') && distToStar >= 1 && distToStar <= 6) {
    return { itemId: 'customDice', exactRoll: distToStar }
  }
  if (player.items.includes('tripleDice') && distToStar >= 7) {
    return { itemId: 'tripleDice' }
  }
  if (player.items.includes('doubleDice') && distToStar >= 5) {
    return { itemId: 'doubleDice' }
  }
  if (player.items.includes('coinMagnet')) {
    const rivals = allPlayers.filter((p) => p.id !== player.id && p.coins >= 4)
    if (rivals.length > 0) {
      const target =
        diff === 'easy'
          ? rivals[Math.floor(Math.random() * rivals.length)]
          : [...rivals].sort((a, b) => b.coins - a.coins)[0]
      return { itemId: 'coinMagnet', targetId: target.id }
    }
  }
  if (player.items.includes('cursedDice')) {
    const rivals = allPlayers.filter((p) => p.id !== player.id && !p.cursed)
    if (rivals.length > 0) {
      const target =
        diff === 'easy'
          ? rivals[Math.floor(Math.random() * rivals.length)]
          : rankPartyPlayers(rivals)[0]
      return { itemId: 'cursedDice', targetId: target.id }
    }
  }
  if (player.items.includes('goldenBoot') && !player.goldenBoot) {
    return { itemId: 'goldenBoot' }
  }
  if (player.items.includes('customDice')) {
    return { itemId: 'customDice', exactRoll: Math.min(6, Math.max(1, distToStar)) }
  }
  return null
}

export default function PartyGame({
  playerConfigs,
  theme = 'obsidian',
  partyOptions = {
    board: 'skylineSpire',
    ruleset: 'party',
    maxTurns: 15,
    minigamePack: 'all',
    bonusStars: true,
  },
  onBackToMenu,
}) {
  const boardId = partyOptions?.board || 'skylineSpire'
  const ruleset = partyOptions?.ruleset === 'pro' ? 'pro' : 'party'
  const isProRules = ruleset === 'pro'
  const board = useMemo(() => getPartyBoard(boardId), [boardId])
  const maxTurns = partyOptions?.maxTurns || (isProRules ? 12 : 15)
  const minigamePack = partyOptions?.minigamePack || 'all'
  const bonusStarsEnabled = isProRules ? true : partyOptions?.bonusStars !== false

  const [players, setPlayers] = useState(() =>
    createInitialPlayers(playerConfigs),
  )
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0)
  const [round, setRound] = useState(1)
  const [phase, setPhase] = useState('intro')
  const [introStep, setIntroStep] = useState('welcome') // 'welcome' | 'guide'
  const [guideSlideIdx, setGuideSlideIdx] = useState(0)
  const [turnOrder, setTurnOrder] = useState(null)
  const [centerBanner, setCenterBanner] = useState(null)
  const [showItemBag, setShowItemBag] = useState(false)
  const [isViewingMap, setIsViewingMap] = useState(false)
  const [starDropTrigger, setStarDropTrigger] = useState(0)
  const [starReveal, setStarReveal] = useState(null)
  const [standingsFlash, setStandingsFlash] = useState(null)
  const [doubleSpacesActive, setDoubleSpacesActive] = useState(false)
  const [homestretchModal, setHomestretchModal] = useState(null)
  const [pendingDuel, setPendingDuel] = useState(null)
  const [pendingVsBattle, setPendingVsBattle] = useState(null)
  const [pendingPhantom, setPendingPhantom] = useState(null)
  const [phantomStep, setPhantomStep] = useState('menu') // 'menu' | 'stealCoins' | 'stealStar'
  const [proBonusStarId, setProBonusStarId] = useState(
    () => pickRandomBonusStarIds(1)[0],
  )
  const [proDraftIdx, setProDraftIdx] = useState(0)
  const [shopStock, setShopStock] = useState(() => createInitialShopStock())
  const [pendingProLucky, setPendingProLucky] = useState(null)
  const [roamingAlly, setRoamingAlly] = useState(null)
  const [pendingAllyShowdown, setPendingAllyShowdown] = useState(null)
  const [rollPopEvent, setRollPopEvent] = useState(null)

  const [starNodeId, setStarNodeId] = useState(() => board.pickNextStarNode(null))
  const [gimmickState, setGimmickState] = useState(() =>
    createInitialGimmickState(),
  )
  const [boardCoins, setBoardCoins] = useState([])
  const [fxEvent, setFxEvent] = useState(null)

  const [diceSession, setDiceSession] = useState(null)
  const [pendingTargetItem, setPendingTargetItem] = useState(null)
  const [pendingJunction, setPendingJunction] = useState(null)
  const [pendingStarPrompt, setPendingStarPrompt] = useState(null)
  const [pendingShop, setPendingShop] = useState(null)
  const [pendingRoulette, setPendingRoulette] = useState(null)
  const [pendingItemMinigame, setPendingItemMinigame] = useState(null)
  const [pendingChanceTime, setPendingChanceTime] = useState(null)
  const [pendingSpaceEvent, setPendingSpaceEvent] = useState(null)
  const [activeMatchup, setActiveMatchup] = useState(null)
  const [bonusAwards, setBonusAwards] = useState([])

  const [statusMessage, setStatusMessage] = useState(
    `Welcome to ${board.name}!`,
  )
  const [activityLog, setActivityLog] = useState([
    `${board.name} (${maxTurns} Turns) — reach the Golden Star with ${STAR_COST} coins!`,
  ])
  const [itemBanner, setItemBanner] = useState(null)
  const [coinPopups, setCoinPopups] = useState([])
  const [cameraMode, setCameraMode] = useState(() => loadCameraMode())
  const [muted, setMuted] = useState(() => isMuted())
  const [lastMinigameId, setLastMinigameId] = useState(null)

  const playersRef = useRef(players)
  const starNodeIdRef = useRef(starNodeId)
  const gimmickRef = useRef(gimmickState)
  const boardCoinsRef = useRef(boardCoins)
  const roundRef = useRef(round)
  const currentPlayerIdxRef = useRef(currentPlayerIdx)
  const moveCtxRef = useRef(null)
  const diceSessionRef = useRef(null)
  const bannerTimersRef = useRef([])
  const starRevealDoneRef = useRef(null)
  const homestretchTriggeredRef = useRef(false)
  const doubleSpacesRef = useRef(false)
  const duelCheckedTurnRef = useRef(false)
  const roamingAllyRef = useRef(null)
  const mountedRef = useRef(true)

  const clearBannerTimers = useCallback(() => {
    for (const id of bannerTimersRef.current) clearTimeout(id)
    bannerTimersRef.current = []
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearBannerTimers()
    }
  }, [clearBannerTimers])

  useEffect(() => {
    playersRef.current = players
  }, [players])

  useEffect(() => {
    starNodeIdRef.current = starNodeId
  }, [starNodeId])

  useEffect(() => {
    gimmickRef.current = gimmickState
  }, [gimmickState])

  useEffect(() => {
    boardCoinsRef.current = boardCoins
  }, [boardCoins])

  useEffect(() => {
    roundRef.current = round
  }, [round])

  useEffect(() => {
    currentPlayerIdxRef.current = currentPlayerIdx
  }, [currentPlayerIdx])

  const activePlayer = players[currentPlayerIdx] || players[0]
  const turnsRemaining = Math.max(1, maxTurns - round + 1)
  const isHomestretch = turnsRemaining <= (maxTurns === 5 ? 2 : 5)
  const activeStarCost =
    gimmickState.starDiscountRounds > 0 ? DISCOUNTED_STAR_COST : STAR_COST
  const partyShopItems = useMemo(
    () => getShopItemsForMode('party', { isHomestretch }),
    [isHomestretch],
  )

  const addLog = useCallback((msg) => {
    setActivityLog((prev) => [msg, ...prev].slice(0, 7))
  }, [])

  const triggerFx = useCallback((nodeId, color, count = 18, shake = 0) => {
    setFxEvent({ id: `${Date.now()}_${Math.random()}`, nodeId, color, count, shake })
  }, [])

  const showBanner = useCallback((text, iconKey = null, color = '#f5b82e', duration = 1550) => {
    const id = `${Date.now()}_${Math.random()}`
    setItemBanner({ id, text, iconKey, color })
    setTimeout(() => {
      if (!mountedRef.current) return
      setItemBanner((prev) => (prev?.id === id ? null : prev))
    }, duration)
  }, [])

  const spawnCoinPopup = useCallback((playerId, delta) => {
    if (!delta) return
    const id = `${Date.now()}_${Math.random()}`
    setCoinPopups((prev) => [...prev, { id, playerId, delta }])
    setTimeout(() => {
      if (!mountedRef.current) return
      setCoinPopups((prev) => prev.filter((p) => p.id !== id))
    }, 1050)
  }, [])

  const updatePlayerById = useCallback((playerId, updater) => {
    setPlayers((prev) => {
      const next = prev.map((p) => {
        if (p.id !== playerId) return p
        const updated = typeof updater === 'function' ? updater(p) : { ...p, ...updater }
        const peak = Math.max(updated.stats?.maxCoins ?? STARTING_COINS, updated.coins)
        return {
          ...updated,
          stats: {
            ...(updated.stats || { maxCoins: STARTING_COINS, minigameWins: 0, eventSpaces: 0 }),
            maxCoins: peak,
          },
        }
      })
      playersRef.current = next
      return next
    })
  }, [])

  const adjustCoins = useCallback(
    (playerId, rawDelta, { allowBoot = false } = {}) => {
      let appliedDelta = rawDelta
      const target = playersRef.current.find((p) => p.id === playerId)
      if (!target) return 0

      if (allowBoot && rawDelta > 0 && target.goldenBoot) {
        appliedDelta = rawDelta * 2
        updatePlayerById(playerId, (p) => ({
          ...p,
          coins: Math.max(0, p.coins + appliedDelta),
          goldenBoot: false,
        }))
        showBanner(
          `${target.name}'s Golden Boot doubled it to +${appliedDelta}!`,
          'goldenBoot',
          '#f5b82e',
          1350,
        )
      } else {
        updatePlayerById(playerId, (p) => ({
          ...p,
          coins: Math.max(0, p.coins + appliedDelta),
        }))
      }

      if (appliedDelta > 0) {
        coinGain()
        spawnCoinPopup(playerId, appliedDelta)
      } else if (appliedDelta < 0) {
        coinLose()
        spawnCoinPopup(playerId, appliedDelta)
      }
      return appliedDelta
    },
    [showBanner, spawnCoinPopup, updatePlayerById],
  )

  const removeOneItem = useCallback(
    (playerId, itemId, { countAsUsed = true } = {}) => {
      updatePlayerById(playerId, (p) => {
        const idx = p.items.indexOf(itemId)
        if (idx === -1) return p
        const nextItems = [...p.items]
        nextItems.splice(idx, 1)
        return {
          ...p,
          items: nextItems,
          stats: {
            ...p.stats,
            itemsUsed: (p.stats?.itemsUsed || 0) + (countAsUsed ? 1 : 0),
          },
        }
      })
    },
    [updatePlayerById],
  )

  const awardItemOrOverflow = useCallback(
    (playerId, itemId, sourceLabel = '') => {
      const player = playersRef.current.find((p) => p.id === playerId)
      const item = SHOP_ITEMS[itemId]
      if (!player || !item) return

      if (player.items.length >= MAX_ITEMS_PER_PLAYER) {
        adjustCoins(playerId, 6)
        const msg = `${player.name}'s bag is full (3/3) — +6 coins!`
        showBanner(msg, null, '#f5b82e', 1550)
        addLog(msg)
        return
      }

      updatePlayerById(playerId, (p) => ({
        ...p,
        items: [...p.items, itemId],
      }))
      specialSpace()
      const msg = sourceLabel
        ? `${player.name} won ${item.name} (${sourceLabel})!`
        : `${player.name} got ${item.name}!`
      showBanner(msg, itemId, '#38bdf8', 1550)
      addLog(msg)
    },
    [addLog, adjustCoins, showBanner, updatePlayerById],
  )

  const getNodeBeforeStar = useCallback(
    (targetStarId) => {
      const prevNode = board.nodes.find(
        (n) =>
          (Array.isArray(n.next) && n.next.includes(targetStarId)) ||
          n.surgeShortcutTo === targetStarId ||
          n.lowTideShortcutTo === targetStarId,
      )
      return prevNode ? prevNode.id : targetStarId
    },
    [board.nodes],
  )

  const dismissStarReveal = useCallback(() => {
    clearBannerTimers()
    setStarReveal(null)
    const cb = starRevealDoneRef.current
    starRevealDoneRef.current = null
    if (cb) cb()
  }, [clearBannerTimers])

  const triggerStarReveal = useCallback(
    ({ nodeId, isFirst = false, onDone }) => {
      clearBannerTimers()
      setStarNodeId(nodeId)
      starNodeIdRef.current = nodeId
      setStarDropTrigger((n) => n + 1)
      setPhase('starReveal')
      specialSpace()

      const zoneName = board.getZoneLabel(nodeId)
      const headline = isFirst
        ? `The first Star is on the ${zoneName}!`
        : `The next Star moved to the ${zoneName}!`

      setStarReveal({ headline, zoneName, isFirst })
      setStatusMessage(headline)
      starRevealDoneRef.current = onDone

      const t = setTimeout(() => {
        if (!mountedRef.current) return
        setStarReveal(null)
        const cb = starRevealDoneRef.current
        starRevealDoneRef.current = null
        if (cb) cb()
      }, 2200)
      bannerTimersRef.current.push(t)
    },
    [board, clearBannerTimers],
  )

  const triggerStandingsFlash = useCallback(
    (title, onDone) => {
      clearBannerTimers()
      const ranked = rankPartyPlayers(playersRef.current)
      setStandingsFlash({ title, ranked })
      const t = setTimeout(() => {
        if (!mountedRef.current) return
        setStandingsFlash(null)
        if (onDone) onDone()
      }, 1700)
      bannerTimersRef.current.push(t)
    },
    [clearBannerTimers],
  )

  const announceSpaceLanding = useCallback(
    (spaceType, player, onDone) => {
      const cfg = SPACE_LANDING_LABELS[spaceType]
      if (!cfg) {
        onDone()
        return
      }
      clearBannerTimers()
      specialSpace()
      setCenterBanner({
        id: `${Date.now()}_${Math.random()}`,
        kind: 'space',
        title: cfg.title,
        subtitle: player ? `${player.name} landed here!` : '',
        color: cfg.color,
        isFinal: spaceType === 'bowser',
      })
      const t = setTimeout(() => {
        if (!mountedRef.current) return
        setCenterBanner(null)
        onDone()
      }, 1050)
      bannerTimersRef.current.push(t)
    },
    [clearBannerTimers],
  )

  const beginPlayerTurnWithBanner = useCallback(
    (playerIdx, playerOverride = null) => {
      clearBannerTimers()
      duelCheckedTurnRef.current = false
      const targetPlayer = playerOverride || playersRef.current[playerIdx]
      if (!targetPlayer) return

      setCurrentPlayerIdx(playerIdx)
      currentPlayerIdxRef.current = playerIdx
      setShowItemBag(false)
      setIsViewingMap(false)
      setPhase('playerBanner')
      setStatusMessage(`${targetPlayer.name}'s turn on ${board.name}!`)

      // Spark Ally perk: +3 coins at turn start
      if (targetPlayer.ally?.id === 'spark') {
        adjustCoins(targetPlayer.id, 3)
        showBanner(
          `Spark Ally: ${targetPlayer.name} gained +3 coins!`,
          null,
          '#06b6d4',
          1200,
        )
        addLog(`Spark Ally gave ${targetPlayer.name} +3 turn-start coins!`)
      }
      setCenterBanner({
        id: `${Date.now()}_${Math.random()}`,
        kind: 'player',
        title: `${targetPlayer.name.toUpperCase()}'S TURN!`,
        subtitle:
          targetPlayer.type === 'cpu'
            ? 'CPU is stepping up to the dice…'
            : 'Use an item or roll the dice!',
        color: targetPlayer.color,
        isFinal: false,
      })

      const t = setTimeout(() => {
        if (!mountedRef.current) return
        setCenterBanner(null)
        setPhase('ready')
      }, 680)
      bannerTimersRef.current.push(t)
    },
    [addLog, adjustCoins, board.name, clearBannerTimers, showBanner],
  )

  const beginRoundWithBanners = useCallback(
    (roundNum, firstPlayerOverride = null) => {
      clearBannerTimers()
      const isFinal = roundNum === maxTurns
      setRound(roundNum)
      roundRef.current = roundNum
      setCurrentPlayerIdx(0)
      currentPlayerIdxRef.current = 0
      setPhase('turnBanner')
      specialSpace()

      const turnsLeft = Math.max(1, maxTurns - roundNum + 1)
      setCenterBanner({
        id: `${Date.now()}_${Math.random()}`,
        kind: 'round',
        title: isFinal ? 'FINAL TURN!' : `TURN ${roundNum}`,
        subtitle: isFinal
          ? `Last chance for Stars on ${board.name}!`
          : `${turnsLeft} turn${turnsLeft === 1 ? '' : 's'} remaining · ${board.name}`,
        color: isFinal ? '#FF4D6D' : '#FACC15',
        isFinal,
      })
      setStatusMessage(
        isFinal ? `FINAL TURN on ${board.name}!` : `Turn ${roundNum} of ${maxTurns}`,
      )

      const t = setTimeout(() => {
        if (!mountedRef.current) return
        beginPlayerTurnWithBanner(0, firstPlayerOverride)
      }, 740)
      bannerTimersRef.current.push(t)
    },
    [beginPlayerTurnWithBanner, board.name, clearBannerTimers, maxTurns],
  )

  const startTurnOrderCeremony = useCallback(() => {
    const initialList = [...playersRef.current]
    setIntroStep('welcome')
    setGuideSlideIdx(0)
    setTurnOrder({
      stage: 'rolling',
      buckets: [initialList],
      activeBucketIdx: 0,
      queue: initialList,
      rolls: {},
      allRolls: {},
      isTieBreak: false,
      orderedPlayers: null,
    })
    setPhase('turnOrder')
    setStatusMessage('Roll the dice to decide Turn Order — highest roll goes first!')
  }, [])

  const advanceTurn = useCallback(() => {
    const idx = currentPlayerIdxRef.current
    const list = playersRef.current
    const actor = list[idx]

    // Homestretch same-space Coin Duel check (turnsRemaining <= 5)
    const remainingTurns = maxTurns - roundRef.current + 1
    if (
      !duelCheckedTurnRef.current &&
      remainingTurns <= (maxTurns === 5 ? 2 : 5) &&
      actor &&
      actor.nodeId !== 0 &&
      actor.coins >= 1
    ) {
      const rival = list.find(
        (p) => p.id !== actor.id && p.nodeId === actor.nodeId && p.coins >= 1,
      )
      if (rival) {
        duelCheckedTurnRef.current = true
        setPendingDuel({
          attackerId: actor.id,
          defenderId: rival.id,
          nodeId: actor.nodeId,
        })
        setPhase('duel')
        setStatusMessage(`DUEL! ${actor.name} vs ${rival.name}!`)
        return
      }
    }

    // Decrement active Ally turn timer at the end of the owner's turn
    if (actor?.ally) {
      const nextTurns = (actor.ally.turnsLeft ?? 1) - 1
      if (nextTurns <= 0) {
        const allyName = actor.ally.name
        updatePlayerById(actor.id, { ally: null })
        addLog(`${actor.name}'s Ally ${allyName} waved goodbye!`)
      } else {
        updatePlayerById(actor.id, (p) => ({
          ...p,
          ally: p.ally ? { ...p.ally, turnsLeft: nextTurns } : null,
        }))
      }
    }

    const nextIdx = idx + 1

    if (nextIdx >= list.length) {
      const matchup = determinePartyMatchup(list)
      setActiveMatchup(matchup)
      setPhase('minigame')
      setStatusMessage(`Round ${roundRef.current} complete — Minigame Time (${matchup.label})!`)
      return
    }

    beginPlayerTurnWithBanner(nextIdx, list[nextIdx])
  }, [addLog, beginPlayerTurnWithBanner, maxTurns, updatePlayerById])

  const handleDuelComplete = useCallback(
    ({ winner, loser, wager, wagerType = 'coins' }) => {
      const duel = pendingDuel
      setPendingDuel(null)
      if (winner && loser && wager > 0) {
        if (wagerType === 'star') {
          updatePlayerById(loser.id, (p) => ({
            ...p,
            stars: Math.max(0, p.stars - 1),
          }))
          updatePlayerById(winner.id, (p) => ({
            ...p,
            stars: p.stars + 1,
          }))
          ladderClimb()
          if (duel?.nodeId !== undefined) {
            triggerFx(duel.nodeId, '#facc15', 30, 0.3)
          }
          showBanner(
            `STAR DUEL! ${winner.name} won a Golden Star from ${loser.name}!`,
            null,
            '#facc15',
            1750,
          )
          addLog(`Star Duel: ${winner.name} won 1 Golden Star from ${loser.name}!`)
          triggerStandingsFlash('Star Duel Standings', () => {
            if (duel?.fromItem) {
              setPhase('ready')
            } else {
              advanceTurn()
            }
          })
          return
        }

        adjustCoins(loser.id, -wager)
        adjustCoins(winner.id, wager)
        if (duel?.nodeId !== undefined) {
          triggerFx(duel.nodeId, '#facc15', 26, 0.28)
        }
        showBanner(
          `Duel! ${winner.name} won ${wager} coins from ${loser.name}!`,
          null,
          '#facc15',
          1550,
        )
        addLog(`Duel: ${winner.name} defeated ${loser.name} and claimed ${wager} coins!`)
      }
      if (duel?.fromItem) {
        setTimeout(() => {
          if (mountedRef.current) setPhase('ready')
        }, 360)
        return
      }
      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 360)
    },
    [
      addLog,
      adjustCoins,
      advanceTurn,
      pendingDuel,
      showBanner,
      triggerFx,
      triggerStandingsFlash,
      updatePlayerById,
    ],
  )

  const continueMovementRef = useRef(null)

  const resolveLandedSpace = useCallback(
    (playerId, nodeId) => {
      const player = playersRef.current.find((p) => p.id === playerId)
      const node = board.nodeMap[nodeId]
      if (!player || !node) {
        advanceTurn()
        return
      }

      const alignment = getAlignmentForSpaceType(node.type)
      updatePlayerById(playerId, { alignment })

      if (node.type === 'start' || node.type === 'shop' || node.type === 'phantom') {
        setStatusMessage(
          `${player.name} ended on ${node.label || (node.type === 'phantom' ? 'Phantom Booth' : 'Shop Space')}.`,
        )
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, 420)
        return
      }

      if (node.type === 'vs' || (isProRules && node.type === 'chanceTime')) {
        announceSpaceLanding('vs', player, () => {
          let collectedPot = 0
          for (const p of playersRef.current) {
            const ante = Math.min(10, p.coins)
            if (ante > 0) {
              adjustCoins(p.id, -ante)
              collectedPot += ante
            }
          }
          const totalPot = Math.max(20, collectedPot)
          triggerFx(nodeId, '#f97316', 24, 0.24)
          showBanner(`VS BATTLE! Pot: ${totalPot} Coins!`, null, '#f97316', 1650)
          addLog(`VS Space! Everyone anted into a ${totalPot}-coin pot!`)
          setPendingVsBattle({ potCoins: totalPot })
          setPhase('vsMinigame')
        })
        return
      }

      if (node.type === 'blue') {
        const baseBlue = doubleSpacesRef.current ? 6 : SPACE_COINS.blue
        const hasAlly = Boolean(player.ally)
        const gained = adjustCoins(playerId, hasAlly ? baseBlue * 2 : baseBlue, {
          allowBoot: true,
        })
        addLog(
          `${player.name} landed on Blue Space (+${gained} coins${hasAlly ? ' · ×2 Ally!' : doubleSpacesRef.current ? ' · 2×!' : ''}).`,
        )
        setStatusMessage(`${player.name} gained +${gained} coins!`)
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, player.type === 'cpu' ? 1100 : 700)
        return
      }

      if (node.type === 'red') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: {
            ...p.stats,
            misfortuneSpaces: (p.stats?.misfortuneSpaces || 0) + 1,
          },
        }))
        const baseRed = doubleSpacesRef.current ? -6 : SPACE_COINS.red
        const hasAlly = Boolean(player.ally)
        const lost = adjustCoins(playerId, hasAlly ? baseRed * 2 : baseRed)
        addLog(
          `${player.name} landed on Red Space (${lost} coins${hasAlly ? ' · ×2 Ally!' : doubleSpacesRef.current ? ' · 2×!' : ''}).`,
        )
        setStatusMessage(`${player.name} lost ${Math.abs(lost)} coins.`)
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, player.type === 'cpu' ? 1100 : 700)
        return
      }

      if (node.type === 'lucky') {
        announceSpaceLanding('lucky', player, () => {
          if (isProRules) {
            setPendingProLucky({ playerId })
            setPhase('proLucky')
            return
          }
          setPendingRoulette({ playerId, spaceType: 'lucky' })
          setPhase('roulette')
        })
        return
      }

      if (node.type === 'unlucky') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: {
            ...p.stats,
            misfortuneSpaces: (p.stats?.misfortuneSpaces || 0) + 1,
          },
        }))
        announceSpaceLanding('unlucky', player, () => {
          if (isProRules) {
            const ranked = rankPartyPlayers(playersRef.current)
            const lastPlace = ranked[ranked.length - 1]
            const gift = Math.min(7, player.coins)
            if (lastPlace && lastPlace.id !== player.id && gift > 0) {
              adjustCoins(player.id, -gift)
              adjustCoins(lastPlace.id, gift)
              showBanner(
                `Pro Unlucky: ${player.name} gave ${gift} coins to ${lastPlace.name}!`,
                null,
                '#f59e0b',
                1650,
              )
              addLog(`Unlucky Space (Pro): ${player.name} gave ${gift} coins to ${lastPlace.name}.`)
            } else {
              adjustCoins(player.id, -gift)
              addLog(`Unlucky Space (Pro): ${player.name} lost ${gift} coins.`)
            }
            setTimeout(() => {
              if (mountedRef.current) advanceTurn()
            }, 1350)
            return
          }
          setPendingRoulette({ playerId, spaceType: 'unlucky' })
          setPhase('roulette')
        })
        return
      }

      if (node.type === 'item') {
        const ranked = rankPartyPlayers(playersRef.current)
        const rankIdx = ranked.findIndex((p) => p.id === playerId)
        announceSpaceLanding('item', player, () => {
          setPendingItemMinigame({
            playerId,
            isTrailing: rankIdx >= Math.ceil(ranked.length / 2),
          })
          setPhase('itemMinigame')
        })
        return
      }

      if (node.type === 'chanceTime') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: { ...p.stats, eventSpaces: (p.stats?.eventSpaces || 0) + 1 },
        }))
        announceSpaceLanding('chanceTime', player, () => {
          setPendingChanceTime({ actorId: playerId })
          setPhase('chanceTime')
        })
        return
      }

      if (node.type === 'event') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: { ...p.stats, eventSpaces: (p.stats?.eventSpaces || 0) + 1 },
        }))
        const boardOutcomes =
          BOARD_EVENT_OUTCOMES[boardId] || BOARD_EVENT_OUTCOMES.skylineSpire
        const outcome =
          Math.random() < 0.65 ? boardOutcomes[0] : boardOutcomes[1]
        announceSpaceLanding('event', player, () => {
          setPendingSpaceEvent({
            spaceType: 'event',
            player,
            outcome,
          })
          setPhase('eventModal')
        })
        return
      }

      if (node.type === 'bowser') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: { ...p.stats, chaosSpaces: (p.stats?.chaosSpaces || 0) + 1 },
        }))
        triggerFx(nodeId, '#ef4444', 22, 0.35)
        announceSpaceLanding('bowser', player, () => {
          if (isProRules) {
            snakeSlide()
            if (player.stars >= 1) {
              updatePlayerById(player.id, (p) => ({
                ...p,
                stars: Math.max(0, p.stars - 1),
              }))
              showBanner(`Chaos Space (Pro): ${player.name} lost 1 Star!`, null, '#ef4444', 1750)
              addLog(`Chaos Space (Pro): ${player.name} lost 1 Golden Star!`)
            } else {
              const halfLoss = Math.floor(player.coins / 2)
              if (halfLoss > 0) adjustCoins(player.id, -halfLoss)
              showBanner(`Chaos Space (Pro): ${player.name} lost ${halfLoss} coins!`, null, '#ef4444', 1750)
              addLog(`Chaos Space (Pro): ${player.name} lost half their coins (-${halfLoss})!`)
            }
            setTimeout(() => {
              if (mountedRef.current) advanceTurn()
            }, 1450)
            return
          }
          const outcome = pickWeightedOutcome('bowser')
          setPendingSpaceEvent({
            spaceType: 'bowser',
            player,
            outcome,
          })
          setPhase('eventModal')
        })
        return
      }

      advanceTurn()
    },
    [
      addLog,
      adjustCoins,
      advanceTurn,
      announceSpaceLanding,
      board.nodeMap,
      boardId,
      isProRules,
      showBanner,
      triggerFx,
      updatePlayerById,
    ],
  )

  const performSingleStep = useCallback(
    (nextNodeId, paidLift = false) => {
      const ctx = moveCtxRef.current
      if (!ctx) return
      const { playerId, stepsLeft, stepIndex } = ctx
      const player = playersRef.current.find((p) => p.id === playerId)
      if (!player) return

      if (paidLift) {
        adjustCoins(playerId, -EXPRESS_LIFT_COST)
        itemUse()
        addLog(`${player.name} rode the Express Lift (-${EXPRESS_LIFT_COST} coins)!`)
        showBanner(`${player.name} took the Express Lift!`, null, '#f5b82e', 1100)
      }

      const remaining = stepsLeft - 1
      ctx.currentNodeId = nextNodeId
      ctx.stepsLeft = remaining
      ctx.stepIndex = stepIndex + 1

      updatePlayerById(playerId, (p) => ({
        ...p,
        nodeId: nextNodeId,
        stats: {
          ...p.stats,
          spacesMoved: (p.stats?.spacesMoved || 0) + 1,
        },
      }))
      stepHop(stepIndex)
      setStatusMessage(
        `${player.name} moving… (${remaining} ${remaining === 1 ? 'step' : 'steps'} left)`,
      )

      // Vex Ally perk: steal 3 coins from any rival passed on the board
      if (player.ally?.id === 'vex') {
        const passedRivals = playersRef.current.filter(
          (p) => p.id !== playerId && p.nodeId === nextNodeId && p.coins > 0,
        )
        for (const rival of passedRivals) {
          const stolen = Math.min(3, rival.coins)
          adjustCoins(rival.id, -stolen)
          adjustCoins(playerId, stolen)
          showBanner(`Vex Ally stole ${stolen} coins from ${rival.name}!`, null, '#8b5cf6', 1200)
          addLog(`Vex Ally stole ${stolen} coins from ${rival.name} for ${player.name}!`)
        }
      }

      // Steal-on-Pass: passing an Ally's current owner steals their Ally!
      const allyOwnerHere = playersRef.current.find(
        (p) => p.id !== playerId && p.nodeId === nextNodeId && p.ally,
      )
      if (allyOwnerHere?.ally) {
        const stolenAlly = allyOwnerHere.ally
        updatePlayerById(allyOwnerHere.id, { ally: null })
        updatePlayerById(playerId, { ally: stolenAlly })
        specialSpace()
        triggerFx(nextNodeId, stolenAlly.color || '#38bdf8', 24, 0.2)
        showBanner(
          `${player.name} stole Ally ${stolenAlly.name} from ${allyOwnerHere.name}!`,
          null,
          stolenAlly.color || '#38bdf8',
          1550,
        )
        addLog(
          `${player.name} passed ${allyOwnerHere.name} and stole Ally ${stolenAlly.name} (${stolenAlly.turnsLeft}T left)!`,
        )
      }

      const coinHere = boardCoinsRef.current.find((c) => c.tileId === nextNodeId)
      if (coinHere) {
        setBoardCoins((prev) => prev.filter((c) => c.tileId !== nextNodeId))
        const gained = adjustCoins(playerId, coinHere.value, { allowBoot: true })
        triggerFx(nextNodeId, '#f5b82e', 14, 0)
        addLog(`${player.name} picked up a +${gained} coin on the board!`)
      }

      setTimeout(() => {
        if (!mountedRef.current) return

        const latestPlayer = playersRef.current.find((p) => p.id === playerId)
        const starPrice =
          gimmickRef.current.starDiscountRounds > 0
            ? DISCOUNTED_STAR_COST
            : STAR_COST

        if (nextNodeId === starNodeIdRef.current && latestPlayer) {
          if (latestPlayer.coins >= starPrice) {
            setPendingStarPrompt({ playerId, nodeId: nextNodeId, cost: starPrice })
            setPhase('starPrompt')
            return
          }
          showBanner(
            `${latestPlayer.name} needs ${starPrice} coins for the Star!`,
            null,
            '#f59e0b',
            1250,
          )
        }

        if (board.nodeMap[nextNodeId]?.type === 'shop') {
          setPendingShop({ playerId, nodeId: nextNodeId })
          setPhase('shop')
          return
        }

        if (board.nodeMap[nextNodeId]?.type === 'phantom') {
          announceSpaceLanding('phantom', latestPlayer, () => {
            setPendingPhantom({ playerId, nodeId: nextNodeId })
            setPhantomStep('menu')
            setPhase('phantom')
          })
          return
        }

        // Roaming Party Ally encounter -> immediate 4P Ally Showdown!
        if (roamingAllyRef.current && nextNodeId === roamingAllyRef.current.nodeId) {
          const encounteredAlly = roamingAllyRef.current
          roamingAllyRef.current = null
          setRoamingAlly(null)
          specialSpace()
          triggerFx(nextNodeId, encounteredAlly.color || '#38bdf8', 28, 0.22)
          showBanner(
            `ALLY SHOWDOWN! Battle for ${encounteredAlly.name}!`,
            null,
            encounteredAlly.color || '#38bdf8',
            1550,
          )
          addLog(
            `${latestPlayer?.name || 'Player'} reached Ally ${encounteredAlly.name} — Showdown Time!`,
          )
          setPendingAllyShowdown({
            ally: encounteredAlly,
            initiatorId: playerId,
          })
          setPhase('allyShowdown')
          return
        }

        continueMovementRef.current?.()
      }, 360)
    },
    [addLog, adjustCoins, announceSpaceLanding, board.nodeMap, showBanner, triggerFx, updatePlayerById],
  )

  const continueMovement = useCallback(() => {
    const ctx = moveCtxRef.current
    if (!ctx) return
    const { playerId, stepsLeft, currentNodeId } = ctx

    if (stepsLeft <= 0) {
      moveCtxRef.current = null
      resolveLandedSpace(playerId, currentNodeId)
      return
    }

    const options = board.getNextOptions(currentNodeId, gimmickRef.current)
    if (options.length === 0) {
      moveCtxRef.current = null
      resolveLandedSpace(playerId, currentNodeId)
      return
    }

    if (options.length === 1) {
      performSingleStep(options[0], false)
      return
    }

    const player = playersRef.current.find((p) => p.id === playerId)
    if (!player) return

    if (player.type === 'cpu') {
      const affordableOpts = options.filter(
        (opt) =>
          !(
            boardId === 'skylineSpire' &&
            currentNodeId === 3 &&
            opt === 18 &&
            player.coins < EXPRESS_LIFT_COST
          ),
      )
      const bestOpt = affordableOpts.reduce((best, opt) => {
        const dOpt = pathToStar(board, opt, starNodeIdRef.current, gimmickRef.current, player.coins).length || Infinity
        const dBest = pathToStar(board, best, starNodeIdRef.current, gimmickRef.current, player.coins).length || Infinity
        return dOpt < dBest ? opt : best
      }, affordableOpts[0])

      setTimeout(() => {
        if (!mountedRef.current) return
        const isLift =
          boardId === 'skylineSpire' && currentNodeId === 3 && bestOpt === 18
        performSingleStep(bestOpt, isLift)
      }, 420)
      return
    }

    setPendingJunction({
      playerId,
      stepsLeft,
      fromNodeId: currentNodeId,
      options,
    })
    setPhase('junction')
  }, [board, boardId, performSingleStep, resolveLandedSpace])

  useEffect(() => {
    continueMovementRef.current = continueMovement
  }, [continueMovement])

  const startRoll = useCallback(
    (player, { diceCount = 1, exactRoll = null, purpose = 'move' } = {}) => {
      setShowItemBag(false)
      setIsViewingMap(false)
      const isCursed = purpose === 'move' && player.cursed && !exactRoll
      const session = {
        id: `${Date.now()}_${Math.random()}`,
        player,
        diceCount,
        maxDie: isCursed ? 3 : 6,
        cursed: isCursed,
        exactRoll,
        purpose,
      }
      diceSessionRef.current = session
      setDiceSession(session)
      if (purpose === 'move') {
        setPhase('rolling')
      }
    },
    [],
  )

  const handleTurnOrderRollComplete = useCallback(
    (rolledPlayer, val) => {
      setTurnOrder((prev) => {
        if (!prev || prev.stage !== 'rolling') return prev
        const nextRolls = { ...prev.rolls, [rolledPlayer.id]: val }
        const nextAllRolls = { ...prev.allRolls, [rolledPlayer.id]: val }
        const nextQueue = prev.queue.slice(1)

        if (nextQueue.length > 0) {
          return {
            ...prev,
            rolls: nextRolls,
            allRolls: nextAllRolls,
            queue: nextQueue,
          }
        }

        // Current bucket finished rolling — split by descending roll
        const activeBucket = prev.buckets[prev.activeBucketIdx] || []
        const byRoll = new Map()
        for (const p of activeBucket) {
          const r = nextRolls[p.id] ?? 1
          if (!byRoll.has(r)) byRoll.set(r, [])
          byRoll.get(r).push(p)
        }
        const sortedRollKeys = Array.from(byRoll.keys()).sort((a, b) => b - a)
        const splitBuckets = sortedRollKeys.map((k) => byRoll.get(k))

        const nextBuckets = [
          ...prev.buckets.slice(0, prev.activeBucketIdx),
          ...splitBuckets,
          ...prev.buckets.slice(prev.activeBucketIdx + 1),
        ]

        const nextTieIdx = nextBuckets.findIndex((b) => b.length > 1)
        if (nextTieIdx !== -1) {
          const tiedPlayers = nextBuckets[nextTieIdx]
          const tiedNames = tiedPlayers.map((p) => p.name).join(' & ')
          setStatusMessage(`Tie-breaker roll for ${tiedNames}!`)
          return {
            ...prev,
            buckets: nextBuckets,
            activeBucketIdx: nextTieIdx,
            queue: [...tiedPlayers],
            rolls: {},
            allRolls: nextAllRolls,
            isTieBreak: true,
          }
        }

        // All buckets resolved! Finalize order highest -> lowest
        const ordered = nextBuckets.flat()
        playersRef.current = ordered
        setPlayers(ordered)
        specialSpace()

        const orderSummary = ordered
          .map((p, idx) => `${idx + 1}. ${p.name} (${nextAllRolls[p.id] ?? '-'})`)
          .join(' → ')
        addLog(`Turn Order set: ${orderSummary}`)
        setStatusMessage(`Turn Order locked! ${ordered[0]?.name} goes first!`)

        const revealTimer = setTimeout(() => {
          if (!mountedRef.current) return
          setTurnOrder(null)
          if (isProRules) {
            setProDraftIdx(0)
            setPhase('proDraft')
            setStatusMessage('Pro Rules: Each player drafts 1 free starting item!')
            return
          }
          triggerStarReveal({
            nodeId: starNodeIdRef.current,
            isFirst: true,
            onDone: () => beginRoundWithBanners(1, ordered[0]),
          })
        }, 1750)
        bannerTimersRef.current.push(revealTimer)

        return {
          ...prev,
          stage: 'revealed',
          buckets: nextBuckets,
          queue: [],
          rolls: nextRolls,
          allRolls: nextAllRolls,
          isTieBreak: false,
          orderedPlayers: ordered,
        }
      })
    },
    [addLog, beginRoundWithBanners, isProRules, triggerStarReveal],
  )

  const handleProDraftPick = useCallback(
    (itemId) => {
      const list = playersRef.current
      const drafter = list[proDraftIdx]
      if (!drafter || !SHOP_ITEMS[itemId]) return

      updatePlayerById(drafter.id, (p) => ({
        ...p,
        items: [...p.items, itemId],
      }))
      itemUse()
      addLog(`Pro Draft: ${drafter.name} picked ${SHOP_ITEMS[itemId].name}.`)

      const nextIdx = proDraftIdx + 1
      if (nextIdx < list.length) {
        setProDraftIdx(nextIdx)
        return
      }

      const bonusDef = getBonusStarDef(proBonusStarId)
      showBanner(
        `Pro Rules Bonus Star: ${bonusDef.title}!`,
        null,
        '#facc15',
        2100,
      )
      addLog(`Pro Rules Bonus Star revealed: ${bonusDef.title}!`)
      triggerStarReveal({
        nodeId: starNodeIdRef.current,
        isFirst: true,
        onDone: () => beginRoundWithBanners(1, list[0]),
      })
    },
    [
      addLog,
      beginRoundWithBanners,
      proBonusStarId,
      proDraftIdx,
      showBanner,
      triggerStarReveal,
      updatePlayerById,
    ],
  )

  // Auto-pick Pro Draft for CPUs
  useEffect(() => {
    if (phase !== 'proDraft') return undefined
    const drafter = playersRef.current[proDraftIdx]
    if (!drafter || drafter.type !== 'cpu') return undefined
    const pick =
      PRO_DRAFT_ITEMS[Math.floor(Math.random() * PRO_DRAFT_ITEMS.length)]
    const t = setTimeout(() => {
      if (mountedRef.current) handleProDraftPick(pick)
    }, 520)
    return () => clearTimeout(t)
  }, [handleProDraftPick, phase, proDraftIdx])

  const handleProLuckyPick = useCallback(
    (choice) => {
      const req = pendingProLucky
      setPendingProLucky(null)
      if (!req) {
        advanceTurn()
        return
      }
      const player = playersRef.current.find((p) => p.id === req.playerId)
      if (!player) {
        advanceTurn()
        return
      }

      if (choice === 'coins') {
        const gained = adjustCoins(player.id, 10, { allowBoot: true })
        addLog(`Lucky Space (Pro): ${player.name} chose +${gained} coins!`)
      } else {
        awardItemOrOverflow(player.id, 'doubleDice', 'Pro Lucky Space')
      }

      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 420)
    },
    [addLog, adjustCoins, advanceTurn, awardItemOrOverflow, pendingProLucky],
  )

  // Auto-pick Pro Lucky for CPUs
  useEffect(() => {
    if (phase !== 'proLucky' || !pendingProLucky) return undefined
    const player = playersRef.current.find((p) => p.id === pendingProLucky.playerId)
    if (!player || player.type !== 'cpu') return undefined
    const choice =
      player.items.length < MAX_ITEMS_PER_PLAYER && player.coins >= 15
        ? 'doubleDice'
        : 'coins'
    const t = setTimeout(() => {
      if (mountedRef.current) handleProLuckyPick(choice)
    }, 650)
    return () => clearTimeout(t)
  }, [handleProLuckyPick, pendingProLucky, phase])

  // Ally Showdown Complete -> 1st place recruits the Ally for 3 turns!
  const handleAllyShowdownComplete = useCallback(
    (payoutMap, podiumRows, playedGame) => {
      const showdown = pendingAllyShowdown
      setPendingAllyShowdown(null)
      if (playedGame?.id) {
        setLastMinigameId(playedGame.id)
      }
      const topRow = podiumRows?.[0]
      const winnerId = topRow?.playerId || showdown?.initiatorId

      setPlayers((prev) => {
        const next = prev.map((p) => {
          const bonus = payoutMap[p.id] || 0
          const isWinner = p.id === winnerId
          const newCoins = p.coins + bonus
          return {
            ...p,
            coins: newCoins,
            ally: isWinner && showdown?.ally
              ? { ...showdown.ally, turnsLeft: ALLY_DURATION_TURNS }
              : p.ally,
            stats: {
              ...p.stats,
              maxCoins: Math.max(p.stats?.maxCoins ?? STARTING_COINS, newCoins),
              minigameWins: (p.stats?.minigameWins || 0) + (isWinner ? 1 : 0),
            },
          }
        })
        playersRef.current = next
        return next
      })

      const winnerName =
        playersRef.current.find((p) => p.id === winnerId)?.name || 'Winner'
      if (showdown?.ally) {
        ladderClimb()
        showBanner(
          `${winnerName} recruited Ally ${showdown.ally.name} (${ALLY_DURATION_TURNS} turns)!`,
          null,
          showdown.ally.color,
          1750,
        )
        addLog(
          `Ally Showdown: ${winnerName} recruited ${showdown.ally.name} (${showdown.ally.perkShort})!`,
        )
      }

      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 420)
    },
    [addLog, pendingAllyShowdown, showBanner],
  )

  // Kick off each sequential Turn Order die roll cleanly
  useEffect(() => {
    if (
      phase !== 'turnOrder' ||
      !turnOrder ||
      turnOrder.stage !== 'rolling' ||
      turnOrder.queue.length === 0 ||
      diceSession
    ) {
      return undefined
    }
    const nextRoller = turnOrder.queue[0]
    const delay = turnOrder.isTieBreak ? 560 : 340
    const t = setTimeout(() => {
      if (!mountedRef.current) return
      startRoll(nextRoller, { diceCount: 1, purpose: 'turnOrder' })
    }, delay)
    return () => clearTimeout(t)
  }, [phase, turnOrder, diceSession, startRoll])

  const handleDiceComplete = useCallback(
    (result) => {
      const session = diceSessionRef.current || diceSession
      diceSessionRef.current = null
      setDiceSession(null)
      if (!session?.player) return

      const rolls = Array.isArray(result)
        ? result.map((n) => Math.max(1, Number(n) || 1))
        : Array.isArray(result?.rolls)
          ? result.rolls.map((n) => Math.max(1, Number(n) || 1))
          : [Math.max(1, Number(result?.total ?? result) || 1)]
      const total = rolls.reduce((sum, n) => sum + n, 0)

      if (session.purpose === 'turnOrder') {
        handleTurnOrderRollComplete(session.player, rolls[0] || 1)
        return
      }

      const player = playersRef.current.find((p) => p.id === session.player.id)
      if (!player) {
        advanceTurn()
        return
      }

      try {
        if (player.cursed && !session.exactRoll) {
          updatePlayerById(player.id, { cursed: false })
        }

        const turboBonus = player.turboBoost ? 5 : 0
        if (turboBonus > 0) {
          updatePlayerById(player.id, { turboBoost: false })
        }
        const dashBonus = player.ally?.id === 'dash' ? 2 : 0
        const finalSteps = Math.max(1, total + turboBonus + dashBonus)

        setRollPopEvent({
          id: `${Date.now()}_${Math.random()}`,
          playerId: player.id,
          value: finalSteps,
          color: player.color,
        })

        addLog(
          `${player.name} rolled ${rolls.length > 1 ? `${rolls.join(' + ')} = ${total}` : total}${turboBonus ? ' (+5 Turbo)' : ''}${dashBonus ? ' (+2 Dash)' : ''}${turboBonus || dashBonus ? ` = ${finalSteps}!` : ''}.`,
        )

        moveCtxRef.current = {
          playerId: player.id,
          stepsLeft: finalSteps,
          currentNodeId: player.nodeId,
          stepIndex: 0,
        }
        setPhase('moving')
        if (continueMovementRef.current) {
          continueMovementRef.current()
        } else {
          advanceTurn()
        }
      } catch {
        moveCtxRef.current = null
        advanceTurn()
      }
    },
    [addLog, advanceTurn, diceSession, handleTurnOrderRollComplete, updatePlayerById],
  )

  const handleUseItem = useCallback(
    (itemId) => {
      if (phase !== 'ready' || !activePlayer || activePlayer.type === 'cpu') return
      const item = SHOP_ITEMS[itemId]
      if (!item) return

      if (itemId === 'doubleDice') {
        removeOneItem(activePlayer.id, itemId)
        itemUse()
        showBanner(`${activePlayer.name} used Double Dice!`, itemId, '#38bdf8', 1100)
        startRoll(activePlayer, { diceCount: 2 })
        return
      }
      if (itemId === 'tripleDice') {
        removeOneItem(activePlayer.id, itemId)
        itemUse()
        showBanner(`${activePlayer.name} used Triple Dice!`, itemId, '#a78bfa', 1100)
        startRoll(activePlayer, { diceCount: 3 })
        return
      }
      if (itemId === 'customDice') {
        setPhase('customPick')
        return
      }
      if (
        itemId === 'cursedDice' ||
        itemId === 'coinMagnet' ||
        itemId === 'swapMirror' ||
        itemId === 'plunderChest' ||
        itemId === 'duelGlove'
      ) {
        if (itemId === 'plunderChest') {
          const hasTarget = playersRef.current.some(
            (p) => p.id !== activePlayer.id && (p.items?.length || 0) > 0,
          )
          if (!hasTarget) {
            showBanner('No opponents have items to plunder!', itemId, '#f59e0b', 1350)
            return
          }
        }
        if (itemId === 'duelGlove') {
          const hasTarget =
            activePlayer.coins >= 1 &&
            playersRef.current.some((p) => p.id !== activePlayer.id && p.coins >= 1)
          if (!hasTarget) {
            showBanner('Both duelists need at least 1 coin!', itemId, '#f59e0b', 1350)
            return
          }
        }
        setPendingTargetItem(itemId)
        setPhase('targetPick')
        return
      }
      if (itemId === 'turboShroom') {
        if (activePlayer.turboBoost) return
        removeOneItem(activePlayer.id, itemId)
        updatePlayerById(activePlayer.id, { turboBoost: true })
        itemUse()
        showBanner(`${activePlayer.name} popped Turbo Cap (+5 next roll)!`, itemId, '#facc15', 1350)
        addLog(`${activePlayer.name} activated Turbo Cap (+5 bonus spaces)!`)
        return
      }
      if (itemId === 'starWhistle') {
        removeOneItem(activePlayer.id, itemId)
        const nextStar = board.pickNextStarNode(starNodeIdRef.current)
        const nextZone = board.getZoneLabel(nextStar)
        addLog(`${activePlayer.name} blew Star Whistle — Star moved to ${nextZone}!`)
        triggerStarReveal({
          nodeId: nextStar,
          isFirst: false,
          onDone: () => setPhase('ready'),
        })
        return
      }
      if (itemId === 'goldenBoot') {
        if (activePlayer.goldenBoot) return
        removeOneItem(activePlayer.id, itemId)
        updatePlayerById(activePlayer.id, { goldenBoot: true })
        itemUse()
        showBanner(`${activePlayer.name} equipped Golden Boot (2× next coins)!`, itemId, '#f5b82e', 1350)
        addLog(`${activePlayer.name} activated Golden Boot.`)
        return
      }
      if (itemId === 'warpBox') {
        const candidates = board.nodes.filter(
          (n) => n.id !== activePlayer.nodeId && n.id !== starNodeIdRef.current,
        )
        const dest =
          candidates[Math.floor(Math.random() * candidates.length)] || board.nodes[0]
        removeOneItem(activePlayer.id, itemId)
        itemUse()
        triggerFx(activePlayer.nodeId, '#38bdf8', 22, 0.16)
        updatePlayerById(activePlayer.id, { nodeId: dest.id })
        setTimeout(() => {
          if (mountedRef.current) triggerFx(dest.id, '#a855f7', 26, 0.2)
        }, 180)
        const zone = board.getZoneLabel(dest.id)
        showBanner(`${activePlayer.name} warped to ${zone}!`, itemId, '#a855f7', 1450)
        addLog(`${activePlayer.name} used Warp Box and teleported to ${zone}!`)
        return
      }
      if (itemId === 'goldenPipe') {
        const destId = getNodeBeforeStar(starNodeIdRef.current)
        removeOneItem(activePlayer.id, itemId)
        ladderClimb()
        triggerFx(activePlayer.nodeId, '#facc15', 22, 0.16)
        updatePlayerById(activePlayer.id, { nodeId: destId })
        setTimeout(() => {
          if (mountedRef.current) triggerFx(destId, '#facc15', 30, 0.24)
        }, 180)
        showBanner(`${activePlayer.name} used Golden Pipe — right by the Star!`, itemId, '#facc15', 1550)
        addLog(`${activePlayer.name} used Golden Pipe and warped right next to the Star!`)
      }
    },
    [
      activePlayer,
      addLog,
      board,
      getNodeBeforeStar,
      phase,
      removeOneItem,
      showBanner,
      startRoll,
      triggerFx,
      triggerStarReveal,
      updatePlayerById,
    ],
  )

  const handleCustomPick = useCallback(
    (num) => {
      if (!activePlayer) return
      removeOneItem(activePlayer.id, 'customDice')
      itemUse()
      showBanner(`${activePlayer.name} locked Custom Dice: ${num}!`, 'customDice', '#f5b82e', 1000)
      startRoll(activePlayer, { diceCount: 1, exactRoll: num })
    },
    [activePlayer, removeOneItem, showBanner, startRoll],
  )

  const handleTargetPick = useCallback(
    (targetId) => {
      const itemId = pendingTargetItem
      setPendingTargetItem(null)
      setPhase('ready')
      if (!activePlayer || !itemId) return
      const target = playersRef.current.find((p) => p.id === targetId)
      if (!target) return

      removeOneItem(activePlayer.id, itemId)
      itemUse()

      if (itemId === 'cursedDice') {
        updatePlayerById(target.id, { cursed: true })
        showBanner(`${activePlayer.name} cursed ${target.name} (1–3 roll)!`, itemId, '#f472b6', 1400)
        addLog(`${activePlayer.name} cursed ${target.name} with Cursed Dice!`)
      } else if (itemId === 'coinMagnet') {
        const stolen = Math.min(5, target.coins)
        adjustCoins(target.id, -stolen)
        adjustCoins(activePlayer.id, stolen)
        showBanner(`${activePlayer.name} stole ${stolen} coins from ${target.name}!`, itemId, '#f5b82e', 1400)
        addLog(`${activePlayer.name} used Coin Magnet on ${target.name} (+${stolen} coins).`)
      } else if (itemId === 'swapMirror') {
        const myNode = activePlayer.nodeId
        const theirNode = target.nodeId
        updatePlayerById(activePlayer.id, { nodeId: theirNode })
        updatePlayerById(target.id, { nodeId: myNode })
        triggerFx(myNode, '#38bdf8', 22, 0.16)
        triggerFx(theirNode, '#a855f7', 22, 0.16)
        showBanner(`${activePlayer.name} swapped spots with ${target.name}!`, itemId, '#a855f7', 1450)
        addLog(`${activePlayer.name} used Swap Mirror with ${target.name}!`)
      } else if (itemId === 'plunderChest') {
        if (target.items.length > 0) {
          const stolenIdx = Math.floor(Math.random() * target.items.length)
          const stolenId = target.items[stolenIdx]
          removeOneItem(target.id, stolenId)
          awardItemOrOverflow(activePlayer.id, stolenId, `Plundered from ${target.name}`)
        }
      } else if (itemId === 'duelGlove') {
        setPendingDuel({
          attackerId: activePlayer.id,
          defenderId: target.id,
          nodeId: activePlayer.nodeId,
          fromItem: true,
        })
        setPhase('duel')
        return
      }
    },
    [
      activePlayer,
      addLog,
      adjustCoins,
      awardItemOrOverflow,
      pendingTargetItem,
      removeOneItem,
      showBanner,
      triggerFx,
      updatePlayerById,
    ],
  )

  // Star Purchase Handler (supports Buy 2 Stars when holding an Ally!)
  const handleStarDecision = useCallback(
    (buyCount) => {
      const prompt = pendingStarPrompt
      setPendingStarPrompt(null)
      if (!prompt) return
      const player = playersRef.current.find((p) => p.id === prompt.playerId)
      if (!player) return
      const cost = prompt.cost ?? STAR_COST
      const count = buyCount === true ? 1 : Number(buyCount) || 0
      const totalCost = cost * count

      if (count > 0 && player.coins >= totalCost) {
        adjustCoins(player.id, -totalCost)
        updatePlayerById(player.id, (p) => ({ ...p, stars: p.stars + count }))
        ladderClimb()
        triggerFx(prompt.nodeId, '#f5b82e', 34, 0.28)
        const nextStar = board.pickNextStarNode(prompt.nodeId)
        const nextZone = board.getZoneLabel(nextStar)
        showBanner(
          count === 2
            ? `★★ ${player.name} bought 2 STARS (Ally ×2)!`
            : `★ ${player.name} got a Star!`,
          null,
          '#f5b82e',
          1800,
        )
        addLog(
          `★ ${player.name} bought ${count} Star${count > 1 ? 's' : ''} for ${totalCost} coins! New Star moved to ${nextZone}.`,
        )

        triggerStarReveal({
          nodeId: nextStar,
          isFirst: false,
          onDone: () => {
            triggerStandingsFlash('Updated Standings', () => {
              setPhase('moving')
              continueMovementRef.current?.()
            })
          },
        })
        return
      } else {
        addLog(`${player.name} skipped the Star Pedestal.`)
      }

      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 380)
    },
    [
      addLog,
      adjustCoins,
      board,
      pendingStarPrompt,
      showBanner,
      triggerFx,
      triggerStandingsFlash,
      triggerStarReveal,
      updatePlayerById,
    ],
  )

  useEffect(() => {
    if (phase !== 'starPrompt' || !pendingStarPrompt) return undefined
    const player = playersRef.current.find((p) => p.id === pendingStarPrompt.playerId)
    if (!player || player.type !== 'cpu') return undefined
    const cost = pendingStarPrompt.cost ?? STAR_COST
    const count = player.ally && player.coins >= cost * 2 ? 2 : 1
    const t = setTimeout(() => handleStarDecision(count), 580)
    return () => clearTimeout(t)
  }, [phase, pendingStarPrompt, handleStarDecision])

  // Shop Handlers
  const handleShopBuy = useCallback(
    (item) => {
      const shop = pendingShop
      setPendingShop(null)
      if (!shop) return
      const player = playersRef.current.find((p) => p.id === shop.playerId)
      const price = item.effectivePrice ?? item.price
      if (player && player.coins >= price && player.items.length < MAX_ITEMS_PER_PLAYER) {
        adjustCoins(player.id, -price)
        updatePlayerById(player.id, (p) => ({
          ...p,
          items: [...p.items, item.id],
          stats: {
            ...p.stats,
            itemsBought: (p.stats?.itemsBought || 0) + 1,
          },
        }))
        if (isProRules) {
          setShopStock((prev) => ({
            ...prev,
            [item.id]: Math.max(0, (prev[item.id] ?? 1) - 1),
          }))
        }
        addLog(`${player.name} bought ${item.name} (${price} coins).`)
        showBanner(`${player.name} bought ${item.name}!`, item.id, '#2dd4bf', 1300)
      }
      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 280)
    },
    [addLog, adjustCoins, isProRules, pendingShop, showBanner, updatePlayerById],
  )

  const handleShopSkip = useCallback(() => {
    setPendingShop(null)
    setPhase('moving')
    setTimeout(() => {
      if (mountedRef.current) continueMovementRef.current?.()
    }, 240)
  }, [])

  // Phantom Booth Handlers (Steal Coins Free / Steal Star 50 Coins / Skip)
  const handlePhantomSkip = useCallback(() => {
    setPendingPhantom(null)
    setPhantomStep('menu')
    setPhase('moving')
    setTimeout(() => {
      if (mountedRef.current) continueMovementRef.current?.()
    }, 240)
  }, [])

  const handlePhantomStealCoins = useCallback(
    (targetId) => {
      const booth = pendingPhantom
      setPendingPhantom(null)
      setPhantomStep('menu')
      if (!booth) return
      const actor = playersRef.current.find((p) => p.id === booth.playerId)
      const target = playersRef.current.find((p) => p.id === targetId)
      if (actor && target && target.coins > 0) {
        const rawSteal = 5 + Math.floor(Math.random() * 6) // 5..10 coins
        const stolen = Math.min(rawSteal, target.coins)
        adjustCoins(target.id, -stolen)
        adjustCoins(actor.id, stolen)
        triggerFx(target.nodeId, '#8b5cf6', 24, 0.2)
        showBanner(
          `Phantom stole ${stolen} coins from ${target.name} for ${actor.name}!`,
          null,
          '#8b5cf6',
          1550,
        )
        addLog(`Phantom Booth: ${actor.name} stole ${stolen} coins from ${target.name}!`)
      }
      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 360)
    },
    [addLog, adjustCoins, pendingPhantom, showBanner, triggerFx],
  )

  const handlePhantomStealStar = useCallback(
    (targetId) => {
      const booth = pendingPhantom
      setPendingPhantom(null)
      setPhantomStep('menu')
      if (!booth) return
      const actor = playersRef.current.find((p) => p.id === booth.playerId)
      const target = playersRef.current.find((p) => p.id === targetId)
      if (actor && target && actor.coins >= 50 && target.stars >= 1) {
        adjustCoins(actor.id, -50)
        updatePlayerById(target.id, (p) => ({ ...p, stars: Math.max(0, p.stars - 1) }))
        updatePlayerById(actor.id, (p) => ({ ...p, stars: p.stars + 1 }))
        ladderClimb()
        triggerFx(target.nodeId, '#8b5cf6', 28, 0.3)
        triggerFx(actor.nodeId, '#facc15', 28, 0.25)
        showBanner(
          `PHANTOM HEIST! ${actor.name} stole a Star from ${target.name}!`,
          null,
          '#facc15',
          1850,
        )
        addLog(`Phantom Booth: ${actor.name} paid 50 coins to steal a Star from ${target.name}!`)
        triggerStandingsFlash('Star Stolen! Updated Standings', () => {
          setPhase('moving')
          continueMovementRef.current?.()
        })
        return
      }
      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 320)
    },
    [addLog, adjustCoins, pendingPhantom, showBanner, triggerFx, triggerStandingsFlash, updatePlayerById],
  )

  // Smart CPU AI for Phantom Booth
  useEffect(() => {
    if (phase !== 'phantom' || !pendingPhantom) return undefined
    const actor = playersRef.current.find((p) => p.id === pendingPhantom.playerId)
    if (!actor || actor.type !== 'cpu') return undefined

    const rivals = playersRef.current.filter((p) => p.id !== actor.id)
    const starLeader = [...rivals]
      .filter((p) => p.stars >= 1)
      .sort((a, b) => b.stars - a.stars || b.coins - a.coins)[0]
    const coinLeader = [...rivals]
      .filter((p) => p.coins >= 1)
      .sort((a, b) => b.coins - a.coins)[0]

    const t = setTimeout(() => {
      if (!mountedRef.current) return
      if (actor.coins >= 50 && starLeader) {
        handlePhantomStealStar(starLeader.id)
      } else if (coinLeader) {
        handlePhantomStealCoins(coinLeader.id)
      } else {
        handlePhantomSkip()
      }
    }, 1250)
    return () => clearTimeout(t)
  }, [handlePhantomSkip, handlePhantomStealCoins, handlePhantomStealStar, pendingPhantom, phase])

  // VS Space Mid-Turn Minigame Complete (70 / 20 / 10 / 0 Pot)
  const handleVsMinigameComplete = useCallback(
    (payoutMap, podiumRows, playedGame) => {
      const pot = pendingVsBattle?.potCoins || 0
      setPendingVsBattle(null)
      if (playedGame?.id) {
        setLastMinigameId(playedGame.id)
      }
      const winnerIds = new Set(
        (podiumRows || []).filter((r) => r.rank === 1).map((r) => r.playerId),
      )

      setPlayers((prev) => {
        const next = prev.map((p) => {
          const bonus = payoutMap[p.id] || 0
          const newCoins = p.coins + bonus
          const newWins = (p.stats?.minigameWins || 0) + (winnerIds.has(p.id) ? 1 : 0)
          return {
            ...p,
            coins: newCoins,
            stats: {
              ...(p.stats || { maxCoins: STARTING_COINS, minigameWins: 0, eventSpaces: 0 }),
              maxCoins: Math.max(p.stats?.maxCoins ?? STARTING_COINS, newCoins),
              minigameWins: newWins,
            },
          }
        })
        playersRef.current = next
        return next
      })

      const firstName = podiumRows?.[0]?.name || 'Winner'
      addLog(`VS Battle (${pot}🪙 pot): ${firstName} took the 70% top prize!`)
      triggerStandingsFlash('VS Battle Results', () => {
        advanceTurn()
      })
    },
    [addLog, advanceTurn, pendingVsBattle?.potCoins, triggerStandingsFlash],
  )

  // Roulette Wheel Complete (Lucky / Unlucky)
  const handleRouletteComplete = useCallback(
    (outcome) => {
      const req = pendingRoulette
      setPendingRoulette(null)
      if (!req || !outcome) {
        advanceTurn()
        return
      }
      const player = playersRef.current.find((p) => p.id === req.playerId)
      if (!player) {
        advanceTurn()
        return
      }

      if (outcome.type === 'coins') {
        const applied = adjustCoins(player.id, outcome.amount, {
          allowBoot: outcome.amount > 0,
        })
        addLog(
          `${player.name} spun ${outcome.title} (${applied >= 0 ? `+${applied}` : applied} coins).`,
        )
      } else if (outcome.type === 'randomItem') {
        const ranked = rankPartyPlayers(playersRef.current)
        const rankIdx = ranked.findIndex((p) => p.id === player.id)
        const picked = pickRandomModeItem(
          'party',
          rankIdx >= Math.ceil(ranked.length / 2),
        )
        if (picked) {
          awardItemOrOverflow(player.id, picked.id, 'Lucky Space')
        }
      } else if (outcome.type === 'loseItem') {
        if (player.items.length > 0) {
          const lostIdx = Math.floor(Math.random() * player.items.length)
          const lostId = player.items[lostIdx]
          removeOneItem(player.id, lostId)
          coinLose()
          const msg = `${player.name} lost ${SHOP_ITEMS[lostId]?.name || 'an item'}!`
          showBanner(msg, lostId, '#f26457', 1400)
          addLog(msg)
        } else {
          adjustCoins(player.id, outcome.fallbackCoins ?? -3)
          addLog(`${player.name} had no items — lost ${Math.abs(outcome.fallbackCoins ?? -3)} coins.`)
        }
      } else if (outcome.type === 'move') {
        const bonus = outcome.amount > 0 ? 4 : -4
        adjustCoins(player.id, bonus, { allowBoot: bonus > 0 })
        addLog(`${player.name} spun ${outcome.title} (${bonus > 0 ? `+${bonus}` : bonus} coins).`)
      }

      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 420)
    },
    [
      addLog,
      adjustCoins,
      advanceTurn,
      awardItemOrOverflow,
      pendingRoulette,
      removeOneItem,
      showBanner,
    ],
  )

  // Item Minigame Complete
  const handleItemMinigameComplete = useCallback(
    (result) => {
      const req = pendingItemMinigame
      setPendingItemMinigame(null)
      if (!req || !result) {
        advanceTurn()
        return
      }
      const player = playersRef.current.find((p) => p.id === req.playerId)
      if (!player) {
        advanceTurn()
        return
      }

      if (result.wonItemId) {
        awardItemOrOverflow(player.id, result.wonItemId, 'Item Space')
      } else if (result.bonusCoins) {
        adjustCoins(player.id, result.bonusCoins)
        showBanner(result.summary || `${player.name} got +${result.bonusCoins} coins!`, null, '#f5b82e', 1450)
        addLog(result.summary || `${player.name} received +${result.bonusCoins} coins.`)
      }

      if (player.ally) {
        adjustCoins(player.id, 5)
        addLog(`Ally Bonus: ${player.name} earned +5 extra coins on the Item Space!`)
      }

      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 400)
    },
    [addLog, adjustCoins, advanceTurn, awardItemOrOverflow, pendingItemMinigame, showBanner],
  )

  // Chance Time Complete
  const handleChanceTimeComplete = useCallback(
    ({ leftPlayer, action, rightPlayer }) => {
      setPendingChanceTime(null)
      if (!leftPlayer || !action || !rightPlayer) {
        advanceTurn()
        return
      }
      const pL = playersRef.current.find((p) => p.id === leftPlayer.id)
      const pR = playersRef.current.find((p) => p.id === rightPlayer.id)
      if (!pL || !pR) {
        advanceTurn()
        return
      }

      if (action.id === 'give5' || action.id === 'give10') {
        const amt = Math.min(action.id === 'give5' ? 5 : 10, pL.coins)
        adjustCoins(pL.id, -amt)
        adjustCoins(pR.id, amt)
        addLog(`Chance Time: ${pL.name} gave ${amt} coins to ${pR.name}!`)
      } else if (action.id === 'giveAllCoins') {
        const amt = pL.coins
        adjustCoins(pL.id, -amt)
        adjustCoins(pR.id, amt)
        addLog(`Chance Time: ${pL.name} gave ALL ${amt} coins to ${pR.name}!`)
      } else if (action.id === 'swapCoins') {
        const cL = pL.coins
        const cR = pR.coins
        updatePlayerById(pL.id, { coins: cR })
        updatePlayerById(pR.id, { coins: cL })
        specialSpace()
        addLog(`Chance Time: ${pL.name} and ${pR.name} swapped coins!`)
      } else if (action.id === 'giveItem') {
        if (pL.items.length > 0 && pR.items.length < MAX_ITEMS_PER_PLAYER) {
          const itemId = pL.items[0]
          removeOneItem(pL.id, itemId)
          updatePlayerById(pR.id, (p) => ({ ...p, items: [...p.items, itemId] }))
          specialSpace()
          addLog(`Chance Time: ${pL.name} gave ${SHOP_ITEMS[itemId]?.name} to ${pR.name}!`)
        } else {
          const amt = Math.min(5, pL.coins)
          adjustCoins(pL.id, -amt)
          adjustCoins(pR.id, amt)
          addLog(`Chance Time: ${pL.name} gave ${amt} coins to ${pR.name}!`)
        }
      } else if (action.id === 'giveAllItems') {
        const spaceLeft = Math.max(0, MAX_ITEMS_PER_PLAYER - pR.items.length)
        const transfer = pL.items.slice(0, spaceLeft)
        const overflowCount = Math.max(0, pL.items.length - spaceLeft)
        updatePlayerById(pL.id, { items: [] })
        if (transfer.length > 0) {
          updatePlayerById(pR.id, (p) => ({ ...p, items: [...p.items, ...transfer] }))
        }
        if (overflowCount > 0) adjustCoins(pR.id, overflowCount * 5)
        specialSpace()
        addLog(`Chance Time: ${pL.name} transferred items to ${pR.name}!`)
      } else if (action.id === 'swapPositions') {
        const nL = pL.nodeId
        const nR = pR.nodeId
        updatePlayerById(pL.id, { nodeId: nR })
        updatePlayerById(pR.id, { nodeId: nL })
        specialSpace()
        addLog(`Chance Time: ${pL.name} and ${pR.name} swapped board positions!`)
      }

      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 450)
    },
    [addLog, adjustCoins, advanceTurn, removeOneItem, updatePlayerById],
  )

  // SpaceEventModal Confirm (Board-Exclusive Events & Bowser)
  const handleSpaceEventConfirm = useCallback(() => {
    const evt = pendingSpaceEvent
    setPendingSpaceEvent(null)
    if (!evt) {
      advanceTurn()
      return
    }

    const { spaceType, player, outcome } = evt

    if (spaceType === 'event') {
      if (outcome.id === 'event_power_surge') {
        setGimmickState((prev) => ({ ...prev, powerSurgeRounds: 1 }))
        ladderClimb()
        triggerFx(16, '#f5b82e', 28, 0.22)
        showBanner('⚡ Power Surge! Golden Skybridge Open!', null, '#f5b82e', 1650)
        addLog(`${player.name} triggered Power Surge — Golden Skybridge open for 1 round!`)
      } else if (outcome.id === 'event_wave_wash') {
        const nextTide = gimmickRef.current.tide === 'low' ? 'high' : 'low'
        setGimmickState((prev) => ({
          ...prev,
          tide: nextTide,
          starDiscountRounds: 1,
        }))
        specialSpace()
        triggerFx(player.nodeId, '#2dd4bf', 28, 0.25)
        showBanner(
          `Wave Wash! ${nextTide === 'high' ? 'HIGH TIDE' : 'LOW TIDE'} + Star Discount (15 coins)!`,
          null,
          '#2dd4bf',
          1750,
        )
        addLog(
          `${player.name} triggered Wave Wash — ${nextTide.toUpperCase()} TIDE & Stars cost 15 coins for 1 round!`,
        )
      } else if (outcome.id === 'event_ticket_check') {
        let engineHits = 0
        let cabooseHits = 0
        for (const p of playersRef.current) {
          const car = board.nodeMap[p.nodeId]?.car
          if (car === 'engine') {
            adjustCoins(p.id, 8, { allowBoot: true })
            engineHits += 1
          } else if (car === 'caboose') {
            const knocked = getCabooseKnockbackNode(p.nodeId)
            updatePlayerById(p.id, { nodeId: knocked })
            cabooseHits += 1
          }
        }
        triggerFx(12, '#f5b82e', 24, 0.24)
        showBanner(
          `Ticket Check! ${engineHits} Engine (+8🪙), ${cabooseHits} Caboose bumped back!`,
          null,
          '#f5b82e',
          1700,
        )
        addLog(
          `Ticket Check: ${engineHits} Engine passenger(s) gained +8 coins; ${cabooseHits} Caboose passenger(s) bumped back.`,
        )
      } else if (outcome.id === 'event_car_shift') {
        const dir = Math.random() < 0.5 ? 1 : -1
        setGimmickState((prev) => ({
          ...prev,
          carShiftCount: (prev.carShiftCount || 0) + 1,
        }))
        for (const p of playersRef.current) {
          const shiftedNode = shiftNodeByCar(p.nodeId, dir)
          updatePlayerById(p.id, { nodeId: shiftedNode })
        }
        ladderClimb()
        triggerFx(6, '#f5b82e', 30, 0.35)
        showBanner(
          `Car Shift! Passengers shifted ${dir > 0 ? 'forward toward Engine!' : 'back toward Caboose!'}`,
          null,
          '#f5b82e',
          1750,
        )
        addLog(
          `Car Shift! All train passengers shifted ${dir > 0 ? 'forward a car' : 'backward a car'}!`,
        )
      } else {
        // Coin Shower / Shoal Treasure
        const candidates = board.nodes.filter(
          (n) => n.id !== 0 && n.id !== starNodeIdRef.current && n.type !== 'shop',
        )
        const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 9)
        setBoardCoins(shuffled.map((n) => ({ tileId: n.id, value: 3 })))
        coinGain()
        showBanner('Coin Shower! 9 gold coins dropped!', null, '#f5b82e', 1600)
        addLog(`${player.name} triggered Coin Shower — 9 gold coins scattered!`)
      }

      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 480)
      return
    }

    if (spaceType === 'bowser') {
      snakeSlide()
      if (outcome.type === 'coins') {
        adjustCoins(player.id, outcome.amount)
        addLog(`Chaos took ${Math.abs(outcome.amount)} coins from ${player.name}!`)
      } else if (outcome.type === 'revolution') {
        const total = playersRef.current.reduce((s, p) => s + p.coins, 0)
        const split = Math.floor(total / playersRef.current.length)
        setPlayers((prev) => {
          const next = prev.map((p) => ({ ...p, coins: split }))
          playersRef.current = next
          return next
        })
        addLog(`Chaos Split! Everyone now has ${split} coins.`)
      } else if (outcome.type === 'charity') {
        const ranked = rankPartyPlayers(playersRef.current)
        const lastPlayer = ranked[ranked.length - 1]
        if (lastPlayer && lastPlayer.id !== player.id) {
          const amt = Math.min(5, player.coins)
          adjustCoins(player.id, -amt)
          adjustCoins(lastPlayer.id, amt)
          addLog(`${player.name} gave ${amt} coins to ${lastPlayer.name}!`)
        }
      } else if (outcome.type === 'loseItem') {
        if (player.items.length > 0) {
          const lostId = player.items[0]
          removeOneItem(player.id, lostId)
          addLog(`Chaos burned ${SHOP_ITEMS[lostId]?.name} from ${player.name}!`)
        } else {
          adjustCoins(player.id, outcome.fallbackCoins ?? -5)
          addLog(`Chaos took ${Math.abs(outcome.fallbackCoins ?? -5)} coins from ${player.name}!`)
        }
      }
      setTimeout(() => {
        if (mountedRef.current) advanceTurn()
      }, 450)
      return
    }

    advanceTurn()
  }, [
    addLog,
    adjustCoins,
    advanceTurn,
    board.nodeMap,
    board.nodes,
    pendingSpaceEvent,
    removeOneItem,
    showBanner,
    triggerFx,
    updatePlayerById,
  ])

  // End-of-round Minigame Complete
  const handleMinigameComplete = useCallback(
    (payoutMap, podiumRows, playedGame) => {
      if (playedGame?.id) {
        setLastMinigameId(playedGame.id)
      }
      const winnerIds = new Set(
        (podiumRows || []).filter((r) => r.rank === 1).map((r) => r.playerId),
      )

      setPlayers((prev) => {
        const next = prev.map((p) => {
          const bonus = payoutMap[p.id] || 0
          const newCoins = p.coins + bonus
          const newWins = (p.stats?.minigameWins || 0) + (winnerIds.has(p.id) ? 1 : 0)
          return {
            ...p,
            coins: newCoins,
            stats: {
              ...(p.stats || { maxCoins: STARTING_COINS, minigameWins: 0, eventSpaces: 0 }),
              maxCoins: Math.max(p.stats?.maxCoins ?? STARTING_COINS, newCoins),
              minigameWins: newWins,
            },
          }
        })
        playersRef.current = next
        return next
      })

      if (roundRef.current >= maxTurns) {
        if (bonusStarsEnabled) {
          const selectedIds = isProRules
            ? [proBonusStarId]
            : pickRandomBonusStarIds(maxTurns >= 20 ? 3 : 2)
          const awards = evaluateBonusStarAwards(playersRef.current, selectedIds)
          setBonusAwards(awards)
          setPhase('bonusStars')
          specialSpace()
        } else {
          setPhase('finished')
          ladderClimb()
        }
        return
      }

      const nextRound = roundRef.current + 1

      // Spawn a roaming Party Ally on Turn 3 and every 6 turns after if none active
      const anyoneHasAlly = playersRef.current.some((p) => Boolean(p.ally))
      if (
        !roamingAllyRef.current &&
        !anyoneHasAlly &&
        (nextRound === 3 || (nextRound > 3 && (nextRound - 3) % 6 === 0))
      ) {
        const ally = pickRandomAlly()
        const openNodes = board.nodes.filter(
          (n) =>
            n.id !== 0 &&
            n.id !== starNodeIdRef.current &&
            n.type !== 'shop' &&
            n.type !== 'phantom',
        )
        const spawnNode =
          openNodes[Math.floor(Math.random() * openNodes.length)] || board.nodes[5]
        const spawned = { ...ally, nodeId: spawnNode.id }
        roamingAllyRef.current = spawned
        setRoamingAlly(spawned)
        triggerFx(spawnNode.id, ally.color, 26, 0.16)
        showBanner(
          `Party Ally ${ally.name} appeared at ${board.getZoneLabel(spawnNode.id)}!`,
          null,
          ally.color,
          1750,
        )
        addLog(
          `Party Ally ${ally.name} (${ally.perkShort}) appeared at ${board.getZoneLabel(spawnNode.id)}!`,
        )
      }

      // Update board-specific round gimmicks
      setGimmickState((prev) => {
        const next = {
          ...prev,
          powerSurgeRounds: Math.max(0, (prev.powerSurgeRounds || 0) - 1),
          starDiscountRounds: Math.max(0, (prev.starDiscountRounds || 0) - 1),
        }
        // Tidepool Atoll flips tide automatically every 2 turns (Rounds 3, 5, 7, ...)
        if (boardId === 'tidepoolAtoll' && nextRound % 2 === 1) {
          next.tide = prev.tide === 'low' ? 'high' : 'low'
        }
        return next
      })

      if (boardId === 'tidepoolAtoll' && nextRound % 2 === 1) {
        const nextTideLabel =
          gimmickRef.current.tide === 'low' ? 'HIGH TIDE' : 'LOW TIDE'
        showBanner(`Tide Shift! Now ${nextTideLabel}!`, null, '#2dd4bf', 1500)
        addLog(`Tide Shift: Tidepool Atoll is now at ${nextTideLabel}!`)
      }

      const firstP = playersRef.current[0]
      const nextTurnsRemaining = maxTurns - nextRound + 1

      triggerStandingsFlash(`Standings After Turn ${roundRef.current}`, () => {
        if (
          maxTurns > 5 &&
          nextTurnsRemaining === 5 &&
          !homestretchTriggeredRef.current
        ) {
          homestretchTriggeredRef.current = true
          const ranked = rankPartyPlayers(playersRef.current)
          // Comeback drama: pick 2nd or 3rd/trailing player
          const pickIdx = Math.min(ranked.length - 1, Math.max(1, ranked.length - 2))
          const predictedPlayer = ranked[pickIdx] || ranked[0]

          setRound(nextRound)
          roundRef.current = nextRound
          setPhase('homestretch')
          specialSpace()
          setHomestretchModal({
            predictedPlayer,
            stage: 'banner',
            nextRound,
          })
          setStatusMessage('HOMESTRETCH! Only 5 turns left!')
          addLog('HOMESTRETCH! Last 5 Turns — Golden Pipe unlocked & Duels enabled!')

          const t = setTimeout(() => {
            if (!mountedRef.current) return
            setHomestretchModal((prev) =>
              prev ? { ...prev, stage: 'vote' } : prev,
            )
          }, 1450)
          bannerTimersRef.current.push(t)
          return
        }

        beginRoundWithBanners(nextRound, firstP)
      })
    },
    [
      addLog,
      beginRoundWithBanners,
      board,
      boardId,
      bonusStarsEnabled,
      isProRules,
      maxTurns,
      proBonusStarId,
      showBanner,
      triggerFx,
      triggerStandingsFlash,
    ],
  )

  const handleSelectHomestretchTwist = useCallback(
    (twistId) => {
      const hs = homestretchModal
      if (!hs) return
      setHomestretchModal(null)
      const picker = hs.predictedPlayer

      if (twistId === 'doubleSpaces') {
        doubleSpacesRef.current = true
        setDoubleSpacesActive(true)
        specialSpace()
        showBanner('2× SPACES! Blue +6 / Red -6 for the rest of the game!', null, '#facc15', 1750)
        addLog(`${picker?.name} chose Double Spaces (Blue +6 / Red -6)!`)
      } else if (twistId === 'coinShower') {
        const candidates = board.nodes.filter(
          (n) => n.id !== 0 && n.id !== starNodeIdRef.current && n.type !== 'shop',
        )
        const shuffled = [...candidates].sort(() => Math.random() - 0.5).slice(0, 9)
        setBoardCoins(shuffled.map((n) => ({ tileId: n.id, value: 3 })))
        coinGain()
        showBanner('Homestretch Coin Shower! 9 gold coins dropped!', null, '#facc15', 1650)
        addLog(`${picker?.name} chose Coin Shower — 9 gold coins scattered!`)
      } else if (twistId === 'starSale') {
        setGimmickState((prev) => ({ ...prev, starDiscountRounds: 1 }))
        ladderClimb()
        showBanner(`Star Sale! Stars cost ${DISCOUNTED_STAR_COST} coins this round!`, null, '#10b981', 1650)
        addLog(`${picker?.name} chose Star Sale (${DISCOUNTED_STAR_COST} coins for 1 round)!`)
      }

      const firstP = playersRef.current[0]
      beginRoundWithBanners(hs.nextRound, firstP)
    },
    [addLog, beginRoundWithBanners, board.nodes, homestretchModal, showBanner],
  )

  // Auto-pick Homestretch twist if predicted player is a CPU
  useEffect(() => {
    if (
      phase !== 'homestretch' ||
      !homestretchModal ||
      homestretchModal.stage !== 'vote' ||
      homestretchModal.predictedPlayer?.type !== 'cpu'
    ) {
      return undefined
    }
    const chosen =
      HOMESTRETCH_TWISTS[Math.floor(Math.random() * HOMESTRETCH_TWISTS.length)]
    const t = setTimeout(() => {
      if (!mountedRef.current) return
      handleSelectHomestretchTwist(chosen.id)
    }, 1150)
    return () => clearTimeout(t)
  }, [handleSelectHomestretchTwist, homestretchModal, phase])

  const handleFinishBonusStars = useCallback(() => {
    setPlayers((prev) => {
      const starBonusMap = {}
      for (const award of bonusAwards) {
        for (const w of award.winners) {
          starBonusMap[w.id] = (starBonusMap[w.id] || 0) + 1
        }
      }
      const next = prev.map((p) => ({
        ...p,
        stars: p.stars + (starBonusMap[p.id] || 0),
      }))
      playersRef.current = next
      return next
    })
    ladderClimb()
    setPhase('finished')
  }, [bonusAwards])

  // CPU Auto Turn in 'ready' phase
  useEffect(() => {
    if (phase !== 'ready' || !activePlayer || activePlayer.type !== 'cpu') {
      return undefined
    }
    const delay = getCpuTurnDelay(activePlayer.difficulty)
    const t = setTimeout(() => {
      if (!mountedRef.current) return
      const decision = choosePartyCpuItem(
        activePlayer,
        playersRef.current,
        board,
        starNodeIdRef.current,
        gimmickRef.current,
      )
      if (decision) {
        const { itemId, exactRoll, targetId } = decision
        removeOneItem(activePlayer.id, itemId)
        itemUse()
        if (itemId === 'doubleDice') {
          showBanner(`${activePlayer.name} used Double Dice!`, itemId, '#38bdf8', 1000)
          startRoll(activePlayer, { diceCount: 2 })
          return
        }
        if (itemId === 'tripleDice') {
          showBanner(`${activePlayer.name} used Triple Dice!`, itemId, '#a78bfa', 1000)
          startRoll(activePlayer, { diceCount: 3 })
          return
        }
        if (itemId === 'customDice') {
          showBanner(`${activePlayer.name} used Custom Dice (${exactRoll})!`, itemId, '#f5b82e', 1000)
          startRoll(activePlayer, { diceCount: 1, exactRoll })
          return
        }
        if (itemId === 'cursedDice' && targetId) {
          const target = playersRef.current.find((p) => p.id === targetId)
          if (target) {
            updatePlayerById(target.id, { cursed: true })
            showBanner(`${activePlayer.name} cursed ${target.name}!`, itemId, '#f472b6', 1100)
            addLog(`${activePlayer.name} cursed ${target.name}!`)
          }
        } else if (itemId === 'coinMagnet' && targetId) {
          const target = playersRef.current.find((p) => p.id === targetId)
          if (target) {
            const stolen = Math.min(5, target.coins)
            adjustCoins(target.id, -stolen)
            adjustCoins(activePlayer.id, stolen)
            showBanner(`${activePlayer.name} stole ${stolen} coins from ${target.name}!`, itemId, '#f5b82e', 1100)
            addLog(`${activePlayer.name} stole ${stolen} coins from ${target.name}!`)
          }
        } else if (itemId === 'goldenBoot') {
          updatePlayerById(activePlayer.id, { goldenBoot: true })
          showBanner(`${activePlayer.name} equipped Golden Boot!`, itemId, '#f5b82e', 1100)
        } else if (itemId === 'warpBox') {
          const candidates = board.nodes.filter(
            (n) => n.id !== activePlayer.nodeId && n.id !== starNodeIdRef.current,
          )
          const dest =
            candidates[Math.floor(Math.random() * candidates.length)] || board.nodes[0]
          triggerFx(activePlayer.nodeId, '#38bdf8', 20, 0.14)
          updatePlayerById(activePlayer.id, { nodeId: dest.id })
          triggerFx(dest.id, '#a855f7', 22, 0.18)
          showBanner(`${activePlayer.name} used Warp Box!`, itemId, '#a855f7', 1150)
          addLog(`${activePlayer.name} used Warp Box!`)
        } else if (itemId === 'goldenPipe') {
          const destId = getNodeBeforeStar(starNodeIdRef.current)
          ladderClimb()
          triggerFx(activePlayer.nodeId, '#facc15', 20, 0.14)
          updatePlayerById(activePlayer.id, { nodeId: destId })
          triggerFx(destId, '#facc15', 26, 0.2)
          showBanner(`${activePlayer.name} used Golden Pipe!`, itemId, '#facc15', 1200)
          addLog(`${activePlayer.name} used Golden Pipe to warp right next to the Star!`)
        } else if (itemId === 'turboShroom') {
          updatePlayerById(activePlayer.id, { turboBoost: true })
          showBanner(`${activePlayer.name} popped Turbo Cap (+5)!`, itemId, '#facc15', 1100)
        } else if (itemId === 'starWhistle') {
          const nextStar = board.pickNextStarNode(starNodeIdRef.current)
          triggerStarReveal({
            nodeId: nextStar,
            isFirst: false,
            onDone: () => setPhase('ready'),
          })
          return
        } else if (itemId === 'swapMirror' && targetId) {
          const target = playersRef.current.find((p) => p.id === targetId)
          if (target) {
            const myNode = activePlayer.nodeId
            updatePlayerById(activePlayer.id, { nodeId: target.nodeId })
            updatePlayerById(target.id, { nodeId: myNode })
            triggerFx(myNode, '#38bdf8', 20, 0.15)
            triggerFx(target.nodeId, '#a855f7', 20, 0.15)
            showBanner(`${activePlayer.name} swapped spots with ${target.name}!`, itemId, '#a855f7', 1150)
          }
        } else if (itemId === 'plunderChest' && targetId) {
          const target = playersRef.current.find((p) => p.id === targetId)
          if (target && target.items.length > 0) {
            const stolenId = target.items[0]
            removeOneItem(target.id, stolenId)
            awardItemOrOverflow(activePlayer.id, stolenId, `Plundered from ${target.name}`)
          }
        } else if (itemId === 'duelGlove' && targetId) {
          setPendingDuel({
            attackerId: activePlayer.id,
            defenderId: targetId,
            nodeId: activePlayer.nodeId,
            fromItem: true,
          })
          setPhase('duel')
          return
        }
      }
      startRoll(activePlayer, { diceCount: 1 })
    }, delay)
    return () => clearTimeout(t)
  }, [
    activePlayer,
    addLog,
    adjustCoins,
    awardItemOrOverflow,
    board,
    getNodeBeforeStar,
    phase,
    removeOneItem,
    showBanner,
    startRoll,
    triggerFx,
    triggerStarReveal,
    updatePlayerById,
  ])

  // Keyboard shortcuts: Space to Roll, C to toggle Camera, Escape to close Item Bag / Map View
  useEffect(() => {
    function onKeyDown(e) {
      if (e.repeat) return
      if (e.code === 'Escape') {
        if (showItemBag) setShowItemBag(false)
        if (isViewingMap) setIsViewingMap(false)
        return
      }
      if (e.code === 'KeyC' && phase !== 'minigame') {
        setCameraMode((prev) => {
          const next = prev === 'follow' ? 'overview' : 'follow'
          try {
            window.localStorage.setItem(CAMERA_STORAGE_KEY, next)
          } catch {
            // ignore
          }
          return next
        })
      } else if (
        e.code === 'Space' &&
        phase === 'ready' &&
        activePlayer?.type === 'human' &&
        !showItemBag &&
        !isViewingMap
      ) {
        e.preventDefault()
        startRoll(activePlayer, { diceCount: 1 })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activePlayer, isViewingMap, phase, showItemBag, startRoll])

  function handleToggleCamera() {
    setCameraMode((prev) => {
      const next = prev === 'follow' ? 'overview' : 'follow'
      try {
        window.localStorage.setItem(CAMERA_STORAGE_KEY, next)
      } catch {
        // ignore
      }
      return next
    })
  }

  function handleToggleMute() {
    setMuted(toggleMuted())
  }

  function handlePlayAgain() {
    clearBannerTimers()
    diceSessionRef.current = null
    moveCtxRef.current = null
    starRevealDoneRef.current = null
    homestretchTriggeredRef.current = false
    doubleSpacesRef.current = false
    duelCheckedTurnRef.current = false
    roamingAllyRef.current = null
    setDiceSession(null)
    setCenterBanner(null)
    setTurnOrder(null)
    setShowItemBag(false)
    setIsViewingMap(false)
    setStarReveal(null)
    setStandingsFlash(null)
    setDoubleSpacesActive(false)
    setHomestretchModal(null)
    setPendingDuel(null)
    setPendingVsBattle(null)
    setPendingPhantom(null)
    setPhantomStep('menu')
    setProBonusStarId(pickRandomBonusStarIds(1)[0])
    setProDraftIdx(0)
    setShopStock(createInitialShopStock())
    setPendingProLucky(null)
    setRoamingAlly(null)
    setPendingAllyShowdown(null)
    const fresh = createInitialPlayers(playerConfigs)
    setPlayers(fresh)
    playersRef.current = fresh
    setCurrentPlayerIdx(0)
    currentPlayerIdxRef.current = 0
    setRound(1)
    roundRef.current = 1
    setStarNodeId(board.pickNextStarNode(null))
    setGimmickState(createInitialGimmickState())
    setBoardCoins([])
    setBonusAwards([])
    setIntroStep('welcome')
    setGuideSlideIdx(0)
    setPhase('intro')
    setStatusMessage(`Welcome back to ${board.name}!`)
    setActivityLog([`New ${board.name} match (${maxTurns} Turns) started!`])
  }

  const finalStandings = useMemo(() => rankPartyPlayers(players), [players])
  const liveRankById = useMemo(() => {
    const labels = ['1st', '2nd', '3rd', '4th']
    const map = {}
    finalStandings.forEach((p, idx) => {
      map[p.id] = labels[idx] || `${idx + 1}th`
    })
    return map
  }, [finalStandings])
  const starZoneLabel = board.getZoneLabel(starNodeId)
  const route = useMemo(() => activePlayer
    ? pathToStar(board, activePlayer.nodeId, starNodeId, gimmickState, activePlayer.coins)
    : [], [board, activePlayer, starNodeId, gimmickState])
  const activeDistToStar = route.length - 1
  function quickStart() {
    if (isProRules) {
      setProDraftIdx(0)
      setPhase('proDraft')
    } else {
      beginRoundWithBanners(1, playersRef.current[0])
    }
  }
  const activeOwnedGroups = groupOwnedItems(activePlayer?.items)
  const activeItemCount = activePlayer?.items?.length || 0
  const guideSlides = BOARD_GUIDE_SLIDES[boardId] || BOARD_GUIDE_SLIDES.skylineSpire
  const activeCameraMode =
    phase === 'starReveal'
      ? 'starFocus'
      : phase === 'intro' || phase === 'turnOrder'
        ? 'panorama'
        : isViewingMap
          ? 'overview'
          : cameraMode

  return (
    <div className="game-screen party-console-screen" data-phase={isViewingMap ? "map" : phase}>
      <header className="game-topbar party-topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onBackToMenu}
          >
            ← Menu
          </button>
          <span className="slanted-dist-pill tabular">
            <StarIcon size={13} />
            <span>{activeDistToStar < 0 ? 'High tide' : activeDistToStar + ' away'}</span>
          </span>
          <span className="star-loc-pill">
            <span>{starZoneLabel}</span>
            <span className="star-cost-inline tabular">
              (<CoinIcon size={14} />
              <span>{activeStarCost}</span>)
            </span>
          </span>
        </div>

        <div className="topbar-right">
          <span
            className={`round-pill tabular ${round === maxTurns ? 'round-pill--final' : ''}`}
          >
            {round === maxTurns
              ? `FINAL TURN (${round}/${maxTurns})`
              : `Turn ${round} / ${maxTurns}`}
          </span>
          {isProRules && (
            <span className="status-badge status-badge--pro">
              PRO · ★ {getBonusStarDef(proBonusStarId).title}
            </span>
          )}
          {doubleSpacesActive && (
            <span className="status-badge status-badge--double">
              2× SPACES (+6/-6)
            </span>
          )}
          {isHomestretch && (
            <span className="status-badge status-badge--homestretch">
              <DuelIcon size={12} />
              <span>HOMESTRETCH</span>
            </span>
          )}
          {gimmickState.starDiscountRounds > 0 && (
            <span className="status-badge status-badge--surge">
              ★ {DISCOUNTED_STAR_COST} Coins
            </span>
          )}
          {boardId === 'skylineSpire' && gimmickState.powerSurgeRounds > 0 && (
            <span className="status-badge status-badge--surge">
              ⚡ Surge Bridge
            </span>
          )}
          {boardId === 'tidepoolAtoll' && (
            <span
              className={`status-badge ${gimmickState.tide === 'low' ? 'status-badge--low-tide' : 'status-badge--high-tide'}`}
            >
              {gimmickState.tide === 'low' ? 'LOW TIDE' : 'HIGH TIDE'}
            </span>
          )}
          {boardId === 'gildedExpress' && (
            <span className="status-badge status-badge--train">
              {gimmickState.carShiftCount > 0
                ? `CAR SHIFT ×${gimmickState.carShiftCount}`
                : '3-CAR EXPRESS'}
            </span>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleToggleCamera}
            title="Toggle camera (C)"
          >
            <CameraIcon size={14} />
            <span>{cameraMode === 'follow' ? 'Follow' : 'Overview'}</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm icon-only-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? <VolumeOffIcon size={15} /> : <VolumeOnIcon size={15} />}
          </button>
          <FullscreenButton />
        </div>
      </header>

      <div className="party-console-body party-console-body--strip">
        {/* Full-Bleed 3D Stage */}
        <div className="board-stage party-stage-full">
          <div className="board-3d-frame board-3d-frame--full">
            <PartyBoard3D
              route={isViewingMap || phase === 'junction' ? route : null}
              boardId={boardId}
              players={players}
              activePlayerId={activePlayer?.id}
              starNodeId={starNodeId}
              starDropTrigger={starDropTrigger}
              roamingAlly={roamingAlly}
              rollPopEvent={rollPopEvent}
              gimmickState={gimmickState}
              cameraMode={activeCameraMode}
              theme={theme}
              boardCoins={boardCoins}
              fxEvent={fxEvent}
            />
          </div>

          {/* Slim Non-Blocking Top-Center Board Narration Toast (hidden during Intro/Host cards) */}
          {phase !== 'intro' && phase !== 'turnOrder' && !starReveal && !standingsFlash && (
            <div className="party-toast-pill" role="status" aria-live="polite">
              <span
                className="player-dot"
                style={{ backgroundColor: activePlayer?.color }}
              />
              <span className="party-toast-text">
                {statusMessage || activityLog[0]}
              </span>
            </div>
          )}

          {itemBanner && (
            <div className="item-banner" style={{ borderColor: itemBanner.color }}>
              {itemBanner.iconKey && <ItemIcon itemId={itemBanner.iconKey} size={18} />}
              <span>{itemBanner.text}</span>
            </div>
          )}

          {/* Panoramic Intro & First-Time Board Gimmick Guide */}
          {phase === 'intro' && (
            <div className="jamboree-host-card" role="dialog" aria-label={`${board.name} Welcome`}>
              {introStep === 'welcome' ? (
                <div className="board-welcome">
                  <span className="board-kicker">{maxTurns} turns · {players.length} players</span>
                  <h2>{board.name}</h2>
                  <p>{boardId === 'skylineSpire' ? 'Ride a lift for 5 coins or take the long way up.' :
                    boardId === 'tidepoolAtoll' ? 'Cross the reef at low tide before the water rises.' :
                    'Race to the engine before the next carriage shift.'}</p>
                  <button className="btn btn-primary" onClick={quickStart}>Quick start · Seat order</button>
                  <div className="jamboree-host-actions">
                    <button className="btn btn-secondary" onClick={startTurnOrderCeremony}>Roll for order</button>
                    <button className="btn btn-secondary" onClick={() => { setIntroStep('guide'); setGuideSlideIdx(0) }}>Tour</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="jamboree-guide-meta">
                    <span className="jamboree-guide-pill">
                      {guideSlides[guideSlideIdx]?.badge}
                    </span>
                    <span className="jamboree-guide-step tabular">
                      {guideSlideIdx + 1} / {guideSlides.length}
                    </span>
                  </div>
                  <h2 className="jamboree-host-title">
                    {guideSlides[guideSlideIdx]?.title}
                  </h2>
                  <p className="jamboree-host-body">
                    {guideSlides[guideSlideIdx]?.body}
                  </p>
                  <div className="jamboree-host-actions">
                    {guideSlideIdx + 1 < guideSlides.length ? (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => setGuideSlideIdx((i) => i + 1)}
                      >
                        Next Tip →
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={startTurnOrderCeremony}
                      >
                        Roll for Turn Order!
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={startTurnOrderCeremony}
                    >
                      Skip
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Roll-for-Turn-Order Ceremony Strip */}
          {phase === 'turnOrder' && turnOrder && (
            <div className="jamboree-order-card" role="status" aria-live="polite">
              <div className="jamboree-host-badge">
                <DiceIcon size={14} />
                <span>
                  {turnOrder.stage === 'revealed'
                    ? 'Turn Order Decided!'
                    : turnOrder.isTieBreak
                      ? 'Tie-Breaker Roll!'
                      : 'Roll for Turn Order'}
                </span>
              </div>

              {turnOrder.stage === 'revealed' && turnOrder.orderedPlayers ? (
                <div className="turn-order-strip">
                  {turnOrder.orderedPlayers.map((p, idx) => (
                    <div key={p.id} className="turn-order-chip">
                      <span className="turn-order-rank tabular">
                        {idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : '4th'}
                      </span>
                      <span
                        className="player-dot"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="turn-order-name">{p.name}</span>
                      <span className="turn-order-roll tabular">
                        {turnOrder.allRolls[p.id]}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="turn-order-strip">
                  {players.map((p) => {
                    const val = turnOrder.allRolls[p.id]
                    const isRollingNow = turnOrder.queue[0]?.id === p.id
                    return (
                      <div
                        key={p.id}
                        className={`turn-order-chip ${isRollingNow ? 'is-rolling-now' : ''}`}
                      >
                        <span
                          className="player-dot"
                          style={{ backgroundColor: p.color }}
                        />
                        <span className="turn-order-name">{p.name}</span>
                        <span className="turn-order-roll tabular">
                          {val ?? '…'}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Star Drop-In Reveal Host Banner */}
          {starReveal && (
            <div className="jamboree-host-card jamboree-star-reveal" role="status" aria-live="polite">
              <div className="jamboree-host-badge">
                <StarIcon size={14} />
                <span>{starReveal.isFirst ? 'First Star Spotted!' : 'New Star Location!'}</span>
              </div>
              <h2 className="jamboree-host-title">{starReveal.headline}</h2>
              <p className="jamboree-host-body">
                Head to <strong>{starReveal.zoneName}</strong> with{' '}
                <strong>{activeStarCost} coins</strong> to claim the Golden Star!
              </p>
              <div className="jamboree-host-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={dismissStarReveal}
                >
                  Got It!
                </button>
              </div>
            </div>
          )}

          {/* Post-Star & Post-Minigame Standings Flash */}
          {standingsFlash && (
            <div className="jamboree-order-card jamboree-standings-flash" role="status" aria-live="polite">
              <div className="jamboree-host-badge">
                <TrophyIcon size={14} />
                <span>{standingsFlash.title}</span>
              </div>
              <div className="turn-order-strip">
                {standingsFlash.ranked.map((p, idx) => (
                  <div key={p.id} className="turn-order-chip">
                    <span className="turn-order-rank tabular">
                      {idx === 0 ? '1st' : idx === 1 ? '2nd' : idx === 2 ? '3rd' : '4th'}
                    </span>
                    <span
                      className="player-dot"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="turn-order-name">{p.name}</span>
                    <span className="standings-flash-score tabular">
                      ★{p.stars} · {p.coins}🪙
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* On-Screen Turn / Player Banner */}
          {centerBanner && (
            <div
              key={centerBanner.id}
              className={`jamboree-turn-banner jamboree-turn-banner--${centerBanner.kind} ${centerBanner.isFinal ? 'is-final' : ''}`}
              role="status"
              aria-live="polite"
            >
              <div className="jamboree-turn-banner-inner">
                {centerBanner.kind === 'player' && (
                  <span
                    className="jamboree-banner-dot"
                    style={{ backgroundColor: centerBanner.color }}
                  />
                )}
                <div className="jamboree-turn-banner-title">
                  {centerBanner.title}
                </div>
                {centerBanner.subtitle && (
                  <div className="jamboree-turn-banner-sub">
                    {centerBanner.subtitle}
                  </div>
                )}
              </div>
            </div>
          )}

          {isViewingMap && phase === 'ready' && (
            <div className="map-view-floating-bar" role="region" aria-label="Map overview controls">
              <div className="map-view-meta">
                <StarIcon size={15} />
                <span>{route.length ? 'Gold path · ' + starZoneLabel : 'Reef closed until low tide'}</span>
                <span className="star-cost-inline tabular">
                  (<CoinIcon size={14} />
                  <span>{activeStarCost}</span>)
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setIsViewingMap(false)}
              >
                Back to My Turn
              </button>
            </div>
          )}

          {phase === 'junction' && pendingJunction && (
            <div className="junction-floating-bar">
              <div className="junction-title">Choose a route · {pendingJunction.stepsLeft} left</div>
              <div className="junction-btns">
                {pendingJunction.options.map((optId) => {
                  const fromNode = board.nodeMap[pendingJunction.fromNodeId]
                  const label =
                    fromNode?.branchLabels?.[optId] || `Go to Tile ${optId}`
                  const isLift =
                    boardId === 'skylineSpire' &&
                    pendingJunction.fromNodeId === 3 &&
                    optId === 18
                  const cantAfford =
                    isLift && (activePlayer?.coins ?? 0) < EXPRESS_LIFT_COST
                  const balance = activePlayer.coins - (isLift ? EXPRESS_LIFT_COST : 0)
                  const via = pathToStar(board, optId, starNodeId, gimmickState, balance)
                  const outcome = previewBranch(board, optId, pendingJunction.stepsLeft, gimmickState, starNodeId)
                  return (
                    <button
                      key={optId}
                      type="button"
                      className="btn btn-primary btn-sm junction-opt-btn"
                      disabled={cantAfford}
                      onClick={() => {
                        setPendingJunction(null)
                        setPhase('moving')
                        performSingleStep(optId, isLift)
                      }}
                    >
                      <span>{label}</span>
                      <span className="junction-dist tabular">
                        {cantAfford ? 'Need 5 coins' : outcome + (via.length ? ' · ★ ' + via.length : ' · High tide')}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {/* Floating Bottom-Center 3-Option Turn Action Dock */}
          {phase === 'ready' && activePlayer?.type === 'human' && !isViewingMap && (
            <div className="party-turn-dock" role="group" aria-label="Turn actions">
              <button
                type="button"
                className="btn btn-primary party-dock-btn party-dock-btn--roll"
                onClick={() => startRoll(activePlayer, { diceCount: 1 })}
              >
                <DiceIcon size={19} />
                <span>
                  {activePlayer.cursed
                    ? 'Roll (1–3)'
                    : activePlayer.turboBoost
                      ? 'Roll (+5!)'
                      : 'Roll'}
                </span>
              </button>

              <button
                type="button"
                className={`btn turn-action-btn turn-action-btn--items party-dock-btn ${activeItemCount === 0 ? 'is-empty' : ''}`}
                disabled={activeItemCount === 0}
                title={
                  activeItemCount === 0
                    ? 'Your item bag is empty (0/3)'
                    : 'Inspect and use an item'
                }
                onClick={() => setShowItemBag(true)}
              >
                <ShopIcon size={16} />
                <span>Items</span>
                <em className="turn-action-count tabular">
                  {activeItemCount}/{MAX_ITEMS_PER_PLAYER}
                </em>
              </button>

              <button
                type="button"
                className="btn turn-action-btn turn-action-btn--map party-dock-btn"
                onClick={() => setIsViewingMap(true)}
              >
                <CameraIcon size={16} />
                <span>Map</span>
              </button>
            </div>
          )}

          {/* Sleek Translucent Bottom Horizontal 4-Player Frosted Strip */}
          <div className="bottom-player-strip" aria-label="Player standings">
            {players.map((p, idx) => {
              const isTurn = idx === currentPlayerIdx
              const pops = coinPopups.filter((c) => c.playerId === p.id)
              const rankLabel = liveRankById[p.id] || `${idx + 1}th`
              return (
                <div
                  key={p.id}
                  className={`strip-player-slot ${isTurn ? 'is-active' : ''}`}
                  style={{ '--player-accent': p.color }}
                >
                  <div className="strip-slot-main">
                    <div className="strip-slot-header">
                      <span className={`corner-rank-badge corner-rank-badge--${rankLabel}`}>
                        {rankLabel}
                      </span>
                      <span
                        className="corner-avatar"
                        style={{ backgroundColor: p.color }}
                        aria-hidden="true"
                      >
                        {p.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="strip-player-name">
                        {p.name}
                        <span className={`align-dot align-dot--${p.alignment}`} />
                      </span>
                    </div>

                    <div className="strip-slot-counts">
                      <span className="hud-star-pill tabular">
                        <StarIcon size={12} />
                        {p.stars}
                      </span>
                      <span className="hud-coin-pill tabular">
                        <CoinIcon size={13} />
                        {p.coins}
                      </span>
                      {p.ally && (
                        <span
                          className="mini-status mini-status--ally tabular"
                          style={{
                            backgroundColor: p.ally.accent || '#e0f2fe',
                            borderColor: p.ally.color || '#0ea5e9',
                            color: '#0f172a',
                          }}
                          title={`${p.ally.name}: ${p.ally.perkShort}`}
                        >
                          {p.ally.name} {p.ally.turnsLeft}T
                        </span>
                      )}
                      {p.turboBoost && (
                        <span className="mini-status mini-status--turbo">+5</span>
                      )}
                      {p.goldenBoot && (
                        <span className="mini-status mini-status--boot">2×</span>
                      )}
                      {p.cursed && (
                        <span className="mini-status mini-status--curse">1–3</span>
                      )}
                    </div>
                  </div>

                  {/* Up to 3 tiny vertical owned-item icons along the right edge */}
                  <div className="strip-item-col" aria-label="Owned items">
                    {[0, 1, 2].map((slotIdx) => {
                      const itemId = p.items[slotIdx]
                      return (
                        <span
                          key={slotIdx}
                          className={`strip-item-pip ${itemId ? 'has-item' : ''}`}
                          title={itemId ? SHOP_ITEMS[itemId]?.name : 'Empty slot'}
                        >
                          {itemId ? <ItemIcon itemId={itemId} size={11} /> : null}
                        </span>
                      )
                    })}
                  </div>

                  {pops.map((pop) => (
                    <span
                      key={pop.id}
                      className={`coin-float ${pop.delta > 0 ? 'coin-float--pos' : 'coin-float--neg'} tabular`}
                    >
                      {pop.delta > 0 ? `+${pop.delta}` : pop.delta}
                    </span>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 3D Dice Overlay */}
      {(phase === 'rolling' || phase === 'turnOrder') && diceSession && (
        <DiceOverlay
          key={diceSession.id}
          session={diceSession}
          onComplete={handleDiceComplete}
        />
      )}

      {/* Pre-Roll Item Bag Modal */}
      {showItemBag && phase === 'ready' && activePlayer?.type === 'human' && (
        <div className="modal-backdrop">
          <div className="modal-card modal-card--compact item-bag-modal">
            <div className="modal-header">
              <span className="modal-badge modal-badge--item">
                <ShopIcon size={14} />
                <span>
                  Item Bag ({activeItemCount}/{MAX_ITEMS_PER_PLAYER})
                </span>
              </span>
              <span className="modal-player-tag">
                <span
                  className="player-dot"
                  style={{ backgroundColor: activePlayer.color }}
                />
                <span>{activePlayer.name}</span>
              </span>
            </div>

            <h3 className="modal-title">Use an Item</h3>
            <p className="modal-desc">
              Pick an item to activate before rolling your dice.
            </p>

            <div className="item-bag-list">
              {activeOwnedGroups.map(({ id, count, item }) => (
                <button
                  key={id}
                  type="button"
                  className="item-bag-row"
                  onClick={() => {
                    setShowItemBag(false)
                    handleUseItem(id)
                  }}
                >
                  <span className="shop-item-pedestal">
                    <ItemIcon itemId={id} size={18} />
                  </span>
                  <div className="item-bag-info">
                    <div className="item-bag-name">
                      <span>{item?.name}</span>
                      {count > 1 && (
                        <span className="item-bag-qty tabular">×{count}</span>
                      )}
                    </div>
                    <p className="item-bag-desc">{item?.description}</p>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowItemBag(false)}
            >
              Back
            </button>
          </div>
        </div>
      )}

      {/* Custom Dice Picker */}
      {phase === 'customPick' && (
        <div className="modal-backdrop">
          <div className="modal-card modal-card--compact">
            <h3 className="modal-title">Custom Dice</h3>
            <p className="modal-desc">Choose your exact roll (1–6):</p>
            <div className="custom-dice-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn btn-secondary custom-num-btn tabular"
                  onClick={() => handleCustomPick(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPhase('ready')}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Target Opponent Picker */}
      {phase === 'targetPick' && pendingTargetItem && (
        <div className="modal-backdrop">
          <div className="modal-card modal-card--compact">
            <h3 className="modal-title">
              {SHOP_ITEMS[pendingTargetItem]?.name}
            </h3>
            <p className="modal-desc">Select an opponent:</p>
            <div className="target-pick-list">
              {players
                .filter((p) => {
                  if (p.id === activePlayer?.id) return false
                  if (pendingTargetItem === 'plunderChest') {
                    return (p.items?.length || 0) > 0
                  }
                  if (pendingTargetItem === 'duelGlove') {
                    return p.coins >= 1
                  }
                  return true
                })
                .map((rival) => (
                  <button
                    key={rival.id}
                    type="button"
                    className="btn btn-secondary target-pick-btn"
                    onClick={() => handleTargetPick(rival.id)}
                  >
                    <span
                      className="player-dot"
                      style={{ backgroundColor: rival.color }}
                    />
                    <span>{rival.name}</span>
                    <span className="tabular">
                      ★{rival.stars} · {rival.coins}🪙
                      {pendingTargetItem === 'plunderChest'
                        ? ` · ${rival.items.length} bag`
                        : ''}
                    </span>
                  </button>
                ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setPendingTargetItem(null)
                setPhase('ready')
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Pro Rules Starting Item Draft */}
      {phase === 'proDraft' && (() => {
        const drafter = players[proDraftIdx]
        if (!drafter) return null
        return (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pro Rules Starting Item Draft">
            <div className="modal-card modal-card--pro-draft">
              <div className="modal-header">
                <span className="modal-badge modal-badge--pro">
                  <StarIcon size={14} />
                  <span>Pro Rules · Starting Draft</span>
                </span>
                <span className="modal-player-tag">
                  <span
                    className="player-dot"
                    style={{ backgroundColor: drafter.color }}
                  />
                  <span>{drafter.name}</span>
                </span>
              </div>
              <h3 className="modal-title">Pick 1 Free Starting Item</h3>
              <p className="modal-desc">
                {drafter.type === 'cpu'
                  ? `${drafter.name} is selecting a starting item…`
                  : `Bonus Star for this match: ${getBonusStarDef(proBonusStarId).title}`}
              </p>
              <div className="item-bag-list">
                {PRO_DRAFT_ITEMS.map((itemId) => {
                  const item = SHOP_ITEMS[itemId]
                  if (!item) return null
                  return (
                    <button
                      key={itemId}
                      type="button"
                      className="item-bag-row"
                      disabled={drafter.type === 'cpu'}
                      onClick={() => handleProDraftPick(itemId)}
                    >
                      <span className="shop-item-pedestal">
                        <ItemIcon itemId={itemId} size={18} />
                      </span>
                      <div className="item-bag-info">
                        <div className="item-bag-name">
                          <span>{item.name}</span>
                          <span className="item-bag-qty">FREE</span>
                        </div>
                        <p className="item-bag-desc">{item.description}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })()}

      {/* Pro Rules Deterministic Lucky Space Choice */}
      {phase === 'proLucky' && pendingProLucky && (() => {
        const player = players.find((p) => p.id === pendingProLucky.playerId)
        if (!player) return null
        const bagFull = player.items.length >= MAX_ITEMS_PER_PLAYER
        return (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Pro Lucky Space">
            <div className="modal-card modal-card--compact">
              <div className="modal-header">
                <span className="modal-badge modal-badge--lucky">
                  <StarIcon size={14} />
                  <span>Pro Lucky Space</span>
                </span>
                <span className="modal-player-tag">
                  <span
                    className="player-dot"
                    style={{ backgroundColor: player.color }}
                  />
                  <span>{player.name}</span>
                </span>
              </div>
              <h3 className="modal-title">Choose Your Lucky Reward</h3>
              <p className="modal-desc">
                {player.type === 'cpu'
                  ? `${player.name} is choosing a reward…`
                  : 'Pro Rules gives you full control:'}
              </p>
              {player.type === 'human' && (
                <div className="phantom-option-list">
                  <button
                    type="button"
                    className="homestretch-twist-btn"
                    onClick={() => handleProLuckyPick('coins')}
                  >
                    <div className="homestretch-twist-head">
                      <strong>+10 Bonus Coins</strong>
                      <span className="homestretch-twist-pill">+10🪙</span>
                    </div>
                    <p>Immediately add 10 coins to your wallet.</p>
                  </button>
                  <button
                    type="button"
                    className="homestretch-twist-btn"
                    onClick={() => handleProLuckyPick('doubleDice')}
                  >
                    <div className="homestretch-twist-head">
                      <strong>{bagFull ? '+6 Coins (Bag Full)' : 'Free Double Dice'}</strong>
                      <span className="homestretch-twist-pill">
                        {bagFull ? '+6🪙' : 'ITEM'}
                      </span>
                    </div>
                    <p>
                      {bagFull
                        ? 'Your bag is 3/3 — take +6 coins instead.'
                        : 'Add a free Double Dice to your item bag.'}
                    </p>
                  </button>
                </div>
              )}
            </div>
          </div>
        )
      })()}

      {/* Star Pedestal Prompt */}
      {phase === 'starPrompt' && pendingStarPrompt && (() => {
        const buyer = players.find((p) => p.id === pendingStarPrompt.playerId)
        const cost = pendingStarPrompt.cost ?? STAR_COST
        const canBuyTwo = Boolean(buyer?.ally && (buyer?.coins ?? 0) >= cost * 2)
        return (
          <div className="modal-backdrop">
            <div className="modal-card modal-card--compact star-prompt-card">
              <div className="star-prompt-icon">
                <StarIcon size={40} />
              </div>
              <h3 className="modal-title">Star Pedestal!</h3>
              <p className="modal-desc">
                Trade <strong>{cost} coins</strong> for a Golden Star?
                {canBuyTwo && (
                  <>
                    <br />
                    <strong>Ally Bonus:</strong> You can buy <strong>2 Stars</strong> for{' '}
                    <strong>{cost * 2} coins</strong>!
                  </>
                )}
              </p>
              {buyer?.type === 'human' ? (
                <div className="modal-actions modal-actions--stack">
                  {canBuyTwo && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleStarDecision(2)}
                    >
                      <StarIcon size={16} />
                      <span>Buy 2 Stars! ({cost * 2}🪙 · Ally ×2)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleStarDecision(1)}
                  >
                    <StarIcon size={16} />
                    <span>Buy 1 Star ({cost}🪙)</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => handleStarDecision(0)}
                  >
                    Skip
                  </button>
                </div>
              ) : (
                <p className="modal-hint">CPU is claiming the Star…</p>
              )}
            </div>
          </div>
        )
      })()}

      {/* Item Shop */}
      {phase === 'shop' && pendingShop && (() => {
        const shopPlayer = players.find((p) => p.id === pendingShop.playerId)
        return (
          <ShopModal
            mode="party"
            player={shopPlayer}
            allPlayers={players}
            items={partyShopItems}
            tileNumber={pendingShop.nodeId}
            isHomestretch={isHomestretch}
            ruleset={ruleset}
            shopStock={shopStock}
            discountRate={shopPlayer?.ally?.id === 'penny' ? 0.5 : 0}
            onBuy={handleShopBuy}
            onSkip={handleShopSkip}
          />
        )
      })()}

      {/* Homestretch — Last 5 Turns Event */}
      {phase === 'homestretch' && homestretchModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Homestretch Event">
          {homestretchModal.stage === 'banner' ? (
            <div className="homestretch-splash-card">
              <div className="homestretch-eyebrow">LAST 5 TURNS</div>
              <h2 className="homestretch-title">HOMESTRETCH!</h2>
              <p className="homestretch-sub">
                Golden Pipe unlocked in Shops · Same-space Coin Duels are LIVE!
              </p>
            </div>
          ) : (
            <div className="modal-card modal-card--homestretch">
              <div className="modal-header">
                <span className="modal-badge modal-badge--homestretch">
                  <StarIcon size={14} />
                  <span>Homestretch · 5 Turns Left!</span>
                </span>
                <span className="modal-player-tag">
                  <span
                    className="player-dot"
                    style={{ backgroundColor: homestretchModal.predictedPlayer?.color }}
                  />
                  <span>{homestretchModal.predictedPlayer?.name}</span>
                </span>
              </div>

              <h3 className="modal-title">Host&apos;s Comeback Prediction!</h3>
              <p className="modal-desc">
                I predict <strong>{homestretchModal.predictedPlayer?.name}</strong> could still win it all!{' '}
                {homestretchModal.predictedPlayer?.type === 'cpu'
                  ? `${homestretchModal.predictedPlayer.name} is picking a Homestretch Twist…`
                  : `${homestretchModal.predictedPlayer?.name}, pick 1 Homestretch Twist:`}
              </p>

              <div className="homestretch-twist-list">
                {HOMESTRETCH_TWISTS.map((twist) => (
                  <button
                    key={twist.id}
                    type="button"
                    className="homestretch-twist-btn"
                    disabled={homestretchModal.predictedPlayer?.type === 'cpu'}
                    onClick={() => handleSelectHomestretchTwist(twist.id)}
                  >
                    <div className="homestretch-twist-head">
                      <strong>{twist.title}</strong>
                      <span className="homestretch-twist-pill">{twist.badge}</span>
                    </div>
                    <p>{twist.description}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Homestretch / Pro Star Coin Duel */}
      {phase === 'duel' && pendingDuel && (
        <DuelModal
          attacker={players.find((p) => p.id === pendingDuel.attackerId)}
          defender={players.find((p) => p.id === pendingDuel.defenderId)}
          ruleset={ruleset}
          onComplete={handleDuelComplete}
        />
      )}

      {/* Party Ally 4P Showdown */}
      {phase === 'allyShowdown' && pendingAllyShowdown && (
        <MinigameHost
          round={round}
          players={players}
          mode="party"
          pack={minigamePack}
          ruleset={ruleset}
          matchup={{ category: 'ffa', label: `ALLY SHOWDOWN · ${pendingAllyShowdown.ally.name.toUpperCase()}` }}
          allyAdvantagePlayerId={pendingAllyShowdown.initiatorId}
          allyName={pendingAllyShowdown.ally.name}
          lastMinigameId={lastMinigameId}
          onComplete={handleAllyShowdownComplete}
        />
      )}

      {/* Lucky / Unlucky Roulette Wheel */}
      {phase === 'roulette' && pendingRoulette && (
        <RouletteWheelModal
          spaceType={pendingRoulette.spaceType}
          player={players.find((p) => p.id === pendingRoulette.playerId)}
          onComplete={handleRouletteComplete}
        />
      )}

      {/* Item Space Minigame */}
      {phase === 'itemMinigame' && pendingItemMinigame && (
        <ItemMinigameModal
          mode="party"
          player={players.find((p) => p.id === pendingItemMinigame.playerId)}
          isTrailing={pendingItemMinigame.isTrailing}
          onComplete={handleItemMinigameComplete}
        />
      )}

      {/* 3-Cube Chance Time */}
      {phase === 'chanceTime' && pendingChanceTime && (
        <ChanceTimeModal
          actor={players.find((p) => p.id === pendingChanceTime.actorId)}
          players={players}
          onComplete={handleChanceTimeComplete}
        />
      )}

      {/* Phantom Booth Modal (Steal Coins Free / Steal Star 50 Coins) */}
      {phase === 'phantom' && pendingPhantom && (() => {
        const actor = players.find((p) => p.id === pendingPhantom.playerId)
        if (!actor) return null
        const rivals = players.filter((p) => p.id !== actor.id)
        const coinRivals = rivals.filter((p) => p.coins > 0)
        const starRivals = rivals.filter((p) => p.stars > 0)
        const canStealStar = actor.coins >= 50 && starRivals.length > 0

        return (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Phantom Booth">
            <div className="modal-card modal-card--phantom">
              <div className="modal-header">
                <span className="modal-badge modal-badge--phantom">
                  <PhantomIcon size={14} />
                  <span>Phantom Booth</span>
                </span>
                <span className="coin-pill tabular">
                  <CoinIcon size={13} />
                  <span>{actor.coins}</span>
                </span>
              </div>

              {actor.type === 'cpu' ? (
                <>
                  <h3 className="modal-title">Phantom is plotting…</h3>
                  <p className="modal-desc">
                    {actor.name} is making a sneaky deal at the Phantom Booth!
                  </p>
                </>
              ) : phantomStep === 'menu' ? (
                <>
                  <h3 className="modal-title">Make a Phantom Deal!</h3>
                  <p className="modal-desc">
                    Hire the Phantom to swipe coins for free, or pay 50 coins to steal a Golden Star!
                  </p>
                  <div className="phantom-option-list">
                    <button
                      type="button"
                      className="homestretch-twist-btn"
                      disabled={coinRivals.length === 0}
                      onClick={() => setPhantomStep('stealCoins')}
                    >
                      <div className="homestretch-twist-head">
                        <strong>Steal Coins (5–10🪙)</strong>
                        <span className="homestretch-twist-pill">FREE</span>
                      </div>
                      <p>Pick a rival and swipe 5–10 coins from their stash.</p>
                    </button>

                    <button
                      type="button"
                      className="homestretch-twist-btn"
                      disabled={!canStealStar}
                      onClick={() => setPhantomStep('stealStar')}
                    >
                      <div className="homestretch-twist-head">
                        <strong>Steal a Golden Star!</strong>
                        <span className="homestretch-twist-pill">50 COINS</span>
                      </div>
                      <p>
                        {starRivals.length === 0
                          ? 'No rival owns a Star yet.'
                          : actor.coins < 50
                            ? `Need ${50 - actor.coins} more coins to hire a Star Heist.`
                            : 'Steal 1 Golden Star straight from a chosen rival!'}
                      </p>
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handlePhantomSkip}
                  >
                    Pass / Skip
                  </button>
                </>
              ) : (
                <>
                  <h3 className="modal-title">
                    {phantomStep === 'stealStar'
                      ? 'Steal a Star (50 Coins)'
                      : 'Steal Coins (Free)'}
                  </h3>
                  <p className="modal-desc">Choose your target:</p>
                  <div className="target-pick-list">
                    {(phantomStep === 'stealStar' ? starRivals : coinRivals).map((rival) => (
                      <button
                        key={rival.id}
                        type="button"
                        className="btn btn-secondary target-pick-btn"
                        onClick={() =>
                          phantomStep === 'stealStar'
                            ? handlePhantomStealStar(rival.id)
                            : handlePhantomStealCoins(rival.id)
                        }
                      >
                        <span
                          className="player-dot"
                          style={{ backgroundColor: rival.color }}
                        />
                        <span>{rival.name}</span>
                        <span className="tabular">
                          ★{rival.stars} · {rival.coins}🪙
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPhantomStep('menu')}
                  >
                    Back
                  </button>
                </>
              )}
            </div>
          </div>
        )
      })()}

      {/* VS Space Immediate 4P FFA Minigame (70/20/10/0 Pot) */}
      {phase === 'vsMinigame' && pendingVsBattle && (
        <MinigameHost
          round={round}
          players={players}
          mode="party"
          pack={minigamePack}
          ruleset={ruleset}
          matchup={{ category: 'ffa', label: `VS BATTLE · ${pendingVsBattle.potCoins}🪙 POT` }}
          lastMinigameId={lastMinigameId}
          potCoins={pendingVsBattle.potCoins}
          onComplete={handleVsMinigameComplete}
        />
      )}

      {/* Event / Chaos Space Modal */}
      {phase === 'eventModal' && pendingSpaceEvent && (
        <SpaceEventModal
          event={pendingSpaceEvent}
          onConfirm={handleSpaceEventConfirm}
        />
      )}

      {/* End-of-Round Minigame Host */}
      {phase === 'minigame' && (
        <MinigameHost
          round={round}
          players={players}
          mode="party"
          pack={minigamePack}
          ruleset={ruleset}
          matchup={activeMatchup}
          lastMinigameId={lastMinigameId}
          onComplete={handleMinigameComplete}
        />
      )}

      {/* Bonus Stars Ceremony */}
      {phase === 'bonusStars' && (
        <div className="modal-backdrop">
          <div className="modal-card bonus-stars-card">
            <div className="minigame-eyebrow">Final Awards</div>
            <h2 className="modal-title">Bonus Stars Ceremony!</h2>
            <div className="bonus-stars-grid">
              {bonusAwards.map((award) => (
                <div key={award.id} className="bonus-star-row">
                  <div className="bonus-star-head">
                    <StarIcon size={18} />
                    <div>
                      <strong>{award.title}</strong>
                      <span>{award.subtitle}</span>
                    </div>
                  </div>
                  <div className="bonus-star-winners">
                    {award.winners.length > 0 ? (
                      award.winners.map((w) => (
                        <span key={w.id} className="bonus-winner-pill">
                          <span
                            className="player-dot"
                            style={{ backgroundColor: w.color }}
                          />
                          {w.name} (+1 ★)
                        </span>
                      ))
                    ) : (
                      <span className="bonus-none">No winner</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleFinishBonusStars}
            >
              <TrophyIcon size={18} />
              <span>Reveal Final Standings</span>
            </button>
          </div>
        </div>
      )}

      {/* Final Winner Screen */}
      {phase === 'finished' && (
        <div className="modal-backdrop">
          <div className="modal-card winner-card">
            <div className="winner-crown">
              <CrownIcon size={36} />
            </div>
            <div className="minigame-eyebrow">Superstar of {board.name}</div>
            <h2 className="winner-title">{finalStandings[0]?.name} Wins!</h2>
            <div className="standings-list">
              {finalStandings.map((p, idx) => (
                <div key={p.id} className="standing-row">
                  <span className="standing-rank tabular">#{idx + 1}</span>
                  <span
                    className="player-dot"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="standing-name">{p.name}</span>
                  <span className="hud-star-pill tabular">
                    <StarIcon size={13} />
                    {p.stars}
                  </span>
                  <span className="hud-coin-pill tabular">
                    <CoinIcon size={13} />
                    {p.coins}
                  </span>
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handlePlayAgain}
              >
                Play Again
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onBackToMenu}
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
