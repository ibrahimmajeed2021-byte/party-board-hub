import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ChanceTimeModal from '../../components/ChanceTimeModal'
import DiceOverlay from '../../components/DiceOverlay'
import {
  CameraIcon,
  CoinIcon,
  CrownIcon,
  DiceIcon,
  ItemIcon,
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

const PARTY_SHOP_ITEMS = getShopItemsForMode('party')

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

function createInitialPlayers(configs) {
  return configs.map((cfg) => ({
    ...cfg,
    nodeId: 0,
    coins: STARTING_COINS,
    stars: 0,
    items: [],
    cursed: false,
    goldenBoot: false,
    alignment: 'good',
    stats: {
      maxCoins: STARTING_COINS,
      minigameWins: 0,
      eventSpaces: 0,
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

function buildBonusStarAwards(players) {
  const maxCoinPeak = Math.max(...players.map((p) => p.stats?.maxCoins ?? p.coins))
  const maxWins = Math.max(...players.map((p) => p.stats?.minigameWins ?? 0))
  const maxEvents = Math.max(...players.map((p) => p.stats?.eventSpaces ?? 0))

  const richWinners = players.filter(
    (p) => (p.stats?.maxCoins ?? p.coins) === maxCoinPeak,
  )
  const minigameWinners =
    maxWins > 0
      ? players.filter((p) => (p.stats?.minigameWins ?? 0) === maxWins)
      : []
  const eventWinners =
    maxEvents > 0
      ? players.filter((p) => (p.stats?.eventSpaces ?? 0) === maxEvents)
      : []

  return [
    {
      id: 'rich',
      title: 'Rich Star',
      subtitle: `Peak coin balance (${maxCoinPeak} coins)`,
      winners: richWinners,
    },
    {
      id: 'minigame',
      title: 'Minigame Star',
      subtitle:
        maxWins > 0
          ? `Most minigame victories (${maxWins} win${maxWins === 1 ? '' : 's'})`
          : 'No minigame wins recorded',
      winners: minigameWinners,
    },
    {
      id: 'event',
      title: 'Event Star',
      subtitle:
        maxEvents > 0
          ? `Most Event & Chance spaces (${maxEvents})`
          : 'No Event spaces landed on',
      winners: eventWinners,
    },
  ]
}

export default function PartyGame({
  playerConfigs,
  theme = 'obsidian',
  partyOptions = {
    board: 'skylineSpire',
    maxTurns: 15,
    minigamePack: 'all',
    bonusStars: true,
  },
  onBackToMenu,
}) {
  const boardId = partyOptions?.board || 'skylineSpire'
  const board = useMemo(() => getPartyBoard(boardId), [boardId])
  const maxTurns = partyOptions?.maxTurns || 15
  const minigamePack = partyOptions?.minigamePack || 'all'
  const bonusStarsEnabled = partyOptions?.bonusStars !== false

  const [players, setPlayers] = useState(() =>
    createInitialPlayers(playerConfigs),
  )
  const [currentPlayerIdx, setCurrentPlayerIdx] = useState(0)
  const [round, setRound] = useState(1)
  const [phase, setPhase] = useState('ready')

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
    `${playerConfigs[0]?.name || 'Player 1'}'s turn — hunt the Star on ${board.name}!`,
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
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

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
  const activeStarCost =
    boardId === 'tidepoolAtoll' && gimmickState.starDiscountRounds > 0
      ? DISCOUNTED_STAR_COST
      : STAR_COST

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
    (playerId, itemId) => {
      updatePlayerById(playerId, (p) => {
        const idx = p.items.indexOf(itemId)
        if (idx === -1) return p
        const nextItems = [...p.items]
        nextItems.splice(idx, 1)
        return { ...p, items: nextItems }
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

  const advanceTurn = useCallback(() => {
    const idx = currentPlayerIdxRef.current
    const list = playersRef.current
    const nextIdx = idx + 1

    if (nextIdx >= list.length) {
      const matchup = determinePartyMatchup(list)
      setActiveMatchup(matchup)
      setPhase('minigame')
      setStatusMessage(`Round ${roundRef.current} complete — Minigame Time (${matchup.label})!`)
      return
    }

    setCurrentPlayerIdx(nextIdx)
    setPhase('ready')
    setStatusMessage(`${list[nextIdx].name}'s turn on ${board.name}.`)
  }, [board.name])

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

      if (node.type === 'start' || node.type === 'shop') {
        setStatusMessage(`${player.name} ended on ${node.label || 'Shop Space'}.`)
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, 420)
        return
      }

      if (node.type === 'blue') {
        const gained = adjustCoins(playerId, SPACE_COINS.blue, { allowBoot: true })
        addLog(`${player.name} landed on Blue Space (+${gained} coins).`)
        setStatusMessage(`${player.name} gained +${gained} coins!`)
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, 550)
        return
      }

      if (node.type === 'red') {
        const lost = adjustCoins(playerId, SPACE_COINS.red)
        addLog(`${player.name} landed on Red Space (${lost} coins).`)
        setStatusMessage(`${player.name} lost ${Math.abs(lost)} coins.`)
        setTimeout(() => {
          if (mountedRef.current) advanceTurn()
        }, 550)
        return
      }

      if (node.type === 'lucky' || node.type === 'unlucky') {
        setPendingRoulette({ playerId, spaceType: node.type })
        setPhase('roulette')
        return
      }

      if (node.type === 'item') {
        const ranked = rankPartyPlayers(playersRef.current)
        const rankIdx = ranked.findIndex((p) => p.id === playerId)
        setPendingItemMinigame({
          playerId,
          isTrailing: rankIdx >= Math.ceil(ranked.length / 2),
        })
        setPhase('itemMinigame')
        return
      }

      if (node.type === 'chanceTime') {
        updatePlayerById(playerId, (p) => ({
          ...p,
          stats: { ...p.stats, eventSpaces: (p.stats?.eventSpaces || 0) + 1 },
        }))
        setPendingChanceTime({ actorId: playerId })
        setPhase('chanceTime')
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
        setPendingSpaceEvent({
          spaceType: 'event',
          player,
          outcome,
        })
        setPhase('eventModal')
        return
      }

      if (node.type === 'bowser') {
        const outcome = pickWeightedOutcome('bowser')
        triggerFx(nodeId, '#ef4444', 22, 0.35)
        setPendingSpaceEvent({
          spaceType: 'bowser',
          player,
          outcome,
        })
        setPhase('eventModal')
        return
      }

      advanceTurn()
    },
    [addLog, adjustCoins, advanceTurn, board.nodeMap, boardId, triggerFx, updatePlayerById],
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

      updatePlayerById(playerId, { nodeId: nextNodeId })
      stepHop(stepIndex)
      setStatusMessage(
        `${player.name} moving… (${remaining} ${remaining === 1 ? 'step' : 'steps'} left)`,
      )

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
          boardId === 'tidepoolAtoll' && gimmickRef.current.starDiscountRounds > 0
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

        continueMovementRef.current?.()
      }, 360)
    },
    [addLog, adjustCoins, board.nodeMap, boardId, showBanner, triggerFx, updatePlayerById],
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
        const dOpt = board.shortestDistance(
          opt,
          starNodeIdRef.current,
          gimmickRef.current,
        )
        const dBest = board.shortestDistance(
          best,
          starNodeIdRef.current,
          gimmickRef.current,
        )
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
      fromNodeId: currentNodeId,
      options,
    })
    setPhase('junction')
  }, [board, boardId, performSingleStep, resolveLandedSpace])

  useEffect(() => {
    continueMovementRef.current = continueMovement
  }, [continueMovement])

  const startRoll = useCallback(
    (player, { diceCount = 1, exactRoll = null } = {}) => {
      const isCursed = player.cursed && !exactRoll
      setDiceSession({
        id: `${Date.now()}_${Math.random()}`,
        player,
        diceCount,
        maxDie: isCursed ? 3 : 6,
        cursed: isCursed,
        exactRoll,
      })
      setPhase('rolling')
    },
    [],
  )

  const handleDiceComplete = useCallback(
    (result) => {
      const session = diceSession
      setDiceSession(null)
      if (!session?.player) return

      const player = playersRef.current.find((p) => p.id === session.player.id)
      if (!player) return

      if (player.cursed && !session.exactRoll) {
        updatePlayerById(player.id, { cursed: false })
      }

      const total = result.total
      addLog(
        `${player.name} rolled ${result.rolls.length > 1 ? `${result.rolls.join(' + ')} = ${total}` : total}.`,
      )

      moveCtxRef.current = {
        playerId: player.id,
        stepsLeft: total,
        currentNodeId: player.nodeId,
        stepIndex: 0,
      }
      setPhase('moving')
      continueMovementRef.current?.()
    },
    [addLog, diceSession, updatePlayerById],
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
      if (itemId === 'cursedDice' || itemId === 'coinMagnet') {
        setPendingTargetItem(itemId)
        setPhase('targetPick')
        return
      }
      if (itemId === 'goldenBoot') {
        if (activePlayer.goldenBoot) return
        removeOneItem(activePlayer.id, itemId)
        updatePlayerById(activePlayer.id, { goldenBoot: true })
        itemUse()
        showBanner(`${activePlayer.name} equipped Golden Boot (2× next coins)!`, itemId, '#f5b82e', 1350)
        addLog(`${activePlayer.name} activated Golden Boot.`)
      }
    },
    [activePlayer, addLog, phase, removeOneItem, showBanner, startRoll, updatePlayerById],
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
      }
    },
    [activePlayer, addLog, adjustCoins, pendingTargetItem, removeOneItem, showBanner, updatePlayerById],
  )

  // Star Purchase Handler
  const handleStarDecision = useCallback(
    (buy) => {
      const prompt = pendingStarPrompt
      setPendingStarPrompt(null)
      if (!prompt) return
      const player = playersRef.current.find((p) => p.id === prompt.playerId)
      if (!player) return
      const cost = prompt.cost ?? STAR_COST

      if (buy && player.coins >= cost) {
        adjustCoins(player.id, -cost)
        updatePlayerById(player.id, (p) => ({ ...p, stars: p.stars + 1 }))
        ladderClimb()
        triggerFx(prompt.nodeId, '#f5b82e', 30, 0.25)
        const nextStar = board.pickNextStarNode(prompt.nodeId)
        setStarNodeId(nextStar)
        const nextZone = board.getZoneLabel(nextStar)
        showBanner(`★ ${player.name} got a Star!`, null, '#f5b82e', 1750)
        addLog(
          `★ ${player.name} bought a Star for ${cost} coins! New Star moved to ${nextZone}.`,
        )
      } else {
        addLog(`${player.name} skipped the Star Pedestal.`)
      }

      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 380)
    },
    [addLog, adjustCoins, board, pendingStarPrompt, showBanner, triggerFx, updatePlayerById],
  )

  useEffect(() => {
    if (phase !== 'starPrompt' || !pendingStarPrompt) return undefined
    const player = playersRef.current.find((p) => p.id === pendingStarPrompt.playerId)
    if (!player || player.type !== 'cpu') return undefined
    const t = setTimeout(() => handleStarDecision(true), 580)
    return () => clearTimeout(t)
  }, [phase, pendingStarPrompt, handleStarDecision])

  // Shop Handlers
  const handleShopBuy = useCallback(
    (item) => {
      const shop = pendingShop
      setPendingShop(null)
      if (!shop) return
      const player = playersRef.current.find((p) => p.id === shop.playerId)
      if (player && player.coins >= item.price && player.items.length < MAX_ITEMS_PER_PLAYER) {
        adjustCoins(player.id, -item.price)
        updatePlayerById(player.id, (p) => ({
          ...p,
          items: [...p.items, item.id],
        }))
        addLog(`${player.name} bought ${item.name} (${item.price} coins).`)
        showBanner(`${player.name} bought ${item.name}!`, item.id, '#2dd4bf', 1300)
      }
      setPhase('moving')
      setTimeout(() => {
        if (mountedRef.current) continueMovementRef.current?.()
      }, 280)
    },
    [addLog, adjustCoins, pendingShop, showBanner, updatePlayerById],
  )

  const handleShopSkip = useCallback(() => {
    setPendingShop(null)
    setPhase('moving')
    setTimeout(() => {
      if (mountedRef.current) continueMovementRef.current?.()
    }, 240)
  }, [])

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
        addLog(`Bowser took ${Math.abs(outcome.amount)} coins from ${player.name}!`)
      } else if (outcome.type === 'revolution') {
        const total = playersRef.current.reduce((s, p) => s + p.coins, 0)
        const split = Math.floor(total / playersRef.current.length)
        setPlayers((prev) => {
          const next = prev.map((p) => ({ ...p, coins: split }))
          playersRef.current = next
          return next
        })
        addLog(`Bowser Revolution! Everyone now has ${split} coins.`)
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
          addLog(`Bowser stole ${SHOP_ITEMS[lostId]?.name} from ${player.name}!`)
        } else {
          adjustCoins(player.id, outcome.fallbackCoins ?? -5)
          addLog(`Bowser took ${Math.abs(outcome.fallbackCoins ?? -5)} coins from ${player.name}!`)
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
          const awards = buildBonusStarAwards(playersRef.current)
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

      setRound(nextRound)
      setCurrentPlayerIdx(0)
      setPhase('ready')
      const firstP = playersRef.current[0]
      setStatusMessage(
        nextRound === maxTurns
          ? `FINAL TURN! ${firstP?.name}'s turn!`
          : `Round ${nextRound} — ${firstP?.name}'s turn!`,
      )
    },
    [addLog, boardId, bonusStarsEnabled, maxTurns, showBanner],
  )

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
        }
      }
      startRoll(activePlayer, { diceCount: 1 })
    }, delay)
    return () => clearTimeout(t)
  }, [
    activePlayer,
    addLog,
    adjustCoins,
    board,
    phase,
    removeOneItem,
    showBanner,
    startRoll,
    updatePlayerById,
  ])

  // Keyboard shortcuts: Space to Roll, C to toggle Camera
  useEffect(() => {
    function onKeyDown(e) {
      if (e.repeat) return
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
        activePlayer?.type === 'human'
      ) {
        e.preventDefault()
        startRoll(activePlayer, { diceCount: 1 })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activePlayer, phase, startRoll])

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
    const fresh = createInitialPlayers(playerConfigs)
    setPlayers(fresh)
    playersRef.current = fresh
    setCurrentPlayerIdx(0)
    setRound(1)
    setStarNodeId(board.pickNextStarNode(null))
    setGimmickState(createInitialGimmickState())
    setBoardCoins([])
    setBonusAwards([])
    setPhase('ready')
    setStatusMessage(`${fresh[0].name}'s turn — hunt the Star on ${board.name}!`)
    setActivityLog([`New ${board.name} match (${maxTurns} Turns) started!`])
  }

  const finalStandings = useMemo(() => rankPartyPlayers(players), [players])
  const starZoneLabel = board.getZoneLabel(starNodeId)
  const activeDistToStar = activePlayer
    ? board.shortestDistance(activePlayer.nodeId, starNodeId, gimmickState)
    : 0
  const activeOwnedGroups = groupOwnedItems(activePlayer?.items)

  return (
    <div className="game-screen">
      <header className="game-topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onBackToMenu}
          >
            ← Menu
          </button>
          <span className="topbar-title">{board.name}</span>
          <span
            className={`round-pill tabular ${round === maxTurns ? 'round-pill--final' : ''}`}
          >
            {round === maxTurns
              ? `FINAL TURN (${round}/${maxTurns})`
              : `Turn ${round} / ${maxTurns}`}
          </span>
        </div>

        <div className="topbar-right">
          <span className="star-loc-pill">
            <StarIcon size={13} />
            <span>
              {starZoneLabel} ({activeStarCost})
            </span>
          </span>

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
          {boardId === 'tidepoolAtoll' && gimmickState.starDiscountRounds > 0 && (
            <span className="status-badge status-badge--surge">
              ★ 15 Coins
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
        </div>
      </header>

      <div className="game-layout">
        <div className="board-stage">
          <PartyBoard3D
            boardId={boardId}
            players={players}
            activePlayerId={activePlayer?.id}
            starNodeId={starNodeId}
            gimmickState={gimmickState}
            cameraMode={cameraMode}
            theme={theme}
            boardCoins={boardCoins}
            fxEvent={fxEvent}
          />

          {itemBanner && (
            <div className="item-banner" style={{ borderColor: itemBanner.color }}>
              {itemBanner.iconKey && <ItemIcon itemId={itemBanner.iconKey} size={18} />}
              <span>{itemBanner.text}</span>
            </div>
          )}

          {phase === 'junction' && pendingJunction && (
            <div className="junction-floating-bar">
              <div className="junction-title">Choose Your Path</div>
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
                  const dist = board.shortestDistance(
                    optId,
                    starNodeId,
                    gimmickState,
                  )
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
                        {dist} to ★
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <aside className="hud-sidebar">
          <div className="hud-card turn-card">
            <div className="turn-card-head">
              <span
                className="player-dot"
                style={{ backgroundColor: activePlayer?.color }}
              />
              <div className="turn-card-meta">
                <strong>{activePlayer?.name}</strong>
                <span className="turn-sub tabular">
                  {activeDistToStar} spaces to ★
                </span>
              </div>
              <span className="turn-type-pill">
                {activePlayer?.type === 'cpu' ? 'CPU' : 'YOUR TURN'}
              </span>
            </div>

            <p className="status-line">{statusMessage}</p>

            {phase === 'ready' && activePlayer?.type === 'human' && (
              <>
                {activeOwnedGroups.length > 0 && (
                  <div className="preroll-items">
                    <span className="preroll-label">Use Item</span>
                    <div className="preroll-chips">
                      {activeOwnedGroups.map(({ id, count, item }) => (
                        <button
                          key={id}
                          type="button"
                          className="item-chip"
                          title={item?.description}
                          onClick={() => handleUseItem(id)}
                        >
                          <ItemIcon itemId={id} size={14} />
                          <span>{item?.name}</span>
                          {count > 1 && <em className="tabular">×{count}</em>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary btn-roll"
                  onClick={() => startRoll(activePlayer, { diceCount: 1 })}
                >
                  <DiceIcon size={18} />
                  <span>
                    {activePlayer.cursed ? 'Roll Cursed (1–3)' : 'Roll Dice'}
                  </span>
                </button>
              </>
            )}
          </div>

          <div className="hud-card players-card">
            <div className="hud-card-title">Standings</div>
            <div className="player-hud-list">
              {players.map((p, idx) => {
                const isTurn = idx === currentPlayerIdx
                const grouped = groupOwnedItems(p.items)
                const pops = coinPopups.filter((c) => c.playerId === p.id)
                return (
                  <div
                    key={p.id}
                    className={`player-hud-row ${isTurn ? 'is-active' : ''}`}
                  >
                    <div className="player-hud-top">
                      <span
                        className="player-dot"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="player-hud-name">
                        {p.name}
                        <span
                          className={`align-dot align-dot--${p.alignment}`}
                          title={
                            p.alignment === 'bad'
                              ? 'Red / Bad space team'
                              : 'Blue / Good space team'
                          }
                        />
                      </span>
                      <span className="hud-star-pill tabular">
                        <StarIcon size={12} />
                        {p.stars}
                      </span>
                      <span className="hud-coin-pill tabular">
                        <CoinIcon size={13} />
                        {p.coins}
                      </span>
                    </div>

                    <div className="player-hud-bottom">
                      <div className="hud-item-strip">
                        {grouped.map(({ id, count }) => (
                          <span
                            key={id}
                            className="hud-mini-item"
                            title={SHOP_ITEMS[id]?.name}
                          >
                            <ItemIcon itemId={id} size={12} />
                            {count > 1 && <span>×{count}</span>}
                          </span>
                        ))}
                        {p.cursed && (
                          <span className="mini-status mini-status--curse">
                            1–3
                          </span>
                        )}
                        {p.goldenBoot && (
                          <span className="mini-status mini-status--boot">
                            2×
                          </span>
                        )}
                      </div>
                      <span className="hud-tile-tag tabular">
                        {board.getShortZone(p.nodeId)}
                      </span>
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

          <div className="hud-card log-card">
            <div className="hud-card-title">Board Feed</div>
            <ul className="log-list">
              {activityLog.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* 3D Dice Overlay */}
      {phase === 'rolling' && diceSession && (
        <DiceOverlay session={diceSession} onComplete={handleDiceComplete} />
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
                .filter((p) => p.id !== activePlayer?.id)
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

      {/* Star Pedestal Prompt */}
      {phase === 'starPrompt' && pendingStarPrompt && (
        <div className="modal-backdrop">
          <div className="modal-card modal-card--compact star-prompt-card">
            <div className="star-prompt-icon">
              <StarIcon size={40} />
            </div>
            <h3 className="modal-title">Star Pedestal!</h3>
            <p className="modal-desc">
              Trade <strong>{pendingStarPrompt.cost ?? STAR_COST} coins</strong> for a Golden Star?
            </p>
            {activePlayer?.type === 'human' ? (
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleStarDecision(true)}
                >
                  <StarIcon size={16} />
                  <span>Buy Star ({pendingStarPrompt.cost ?? STAR_COST})</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleStarDecision(false)}
                >
                  Skip
                </button>
              </div>
            ) : (
              <p className="modal-hint">CPU is claiming the Star…</p>
            )}
          </div>
        </div>
      )}

      {/* Item Shop */}
      {phase === 'shop' && pendingShop && (
        <ShopModal
          mode="party"
          player={players.find((p) => p.id === pendingShop.playerId)}
          allPlayers={players}
          items={PARTY_SHOP_ITEMS}
          tileNumber={pendingShop.nodeId}
          onBuy={handleShopBuy}
          onSkip={handleShopSkip}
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

      {/* Event / Bowser Space Modal */}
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
