import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ChanceTimeModal from '../../components/ChanceTimeModal'
import DiceOverlay from '../../components/DiceOverlay'
import FullscreenButton from '../../components/FullscreenButton'
import {
  BoostIcon,
  BootIcon,
  BowserIcon,
  ChanceIcon,
  CoinIcon,
  CrownIcon,
  CurseIcon,
  DiceIcon,
  EventIcon,
  GiftIcon,
  ItemIcon,
  LadderIcon,
  LuckyIcon,
  MagnetIcon,
  ShieldIcon,
  ShopIcon,
  SnakeIcon,
  SwapIcon,
  TargetIcon,
  UnluckyIcon,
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
import {
  chooseCpuItem,
  chooseCpuTarget,
  getCpuTurnDelay,
} from '../../engine/cpuAI'
import {
  coinGain,
  coinLose,
  diceLand,
  isMuted,
  itemUse,
  ladderClimb,
  snakeSlide,
  stepHop,
  toggleMuted,
} from '../../engine/sound'
import { getMinigamePool } from '../../minigames'
import {
  getActiveConnections,
  getTileType,
  SHOP_TILES,
  TOTAL_TILES,
} from './boardData'
import SnakesBoard3D from './SnakesBoard3D'

const CAMERA_MODE_KEY = 'pbh_camera_mode'

function loadInitialCameraMode() {
  try {
    const saved = window.localStorage.getItem(CAMERA_MODE_KEY)
    return saved === 'overview' ? 'overview' : 'follow'
  } catch {
    return 'follow'
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function createInitialPlayers(configs) {
  return configs.map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    type: p.type,
    difficulty: p.difficulty || 'normal',
    position: 1,
    coins: STARTING_COINS,
    items: [],
    cursed: false,
    goldenBoot: false,
    ladderBoost: false,
  }))
}

export default function SnakesGame({
  playerConfigs,
  theme = 'obsidian',
  onBackToMenu,
}) {
  const [players, setPlayers] = useState(() => createInitialPlayers(playerConfigs))
  const [currentTurn, setCurrentTurn] = useState(0)
  const [round, setRound] = useState(1)
  const [phase, setPhase] = useState('idle') // idle | rolling | moving | sliding | shop | modal | minigame | finished
  const [diceDisplay, setDiceDisplay] = useState([1])
  const [rollSumPop, setRollSumPop] = useState(null)
  const [activeDiceMode, setActiveDiceMode] = useState('normal') // normal | doubleDice | tripleDice
  const [boardFlippedRounds, setBoardFlippedRounds] = useState(0)
  const [toast, setToast] = useState('Roll the die to begin.')
  const [logs, setLogs] = useState(['Match started — first to Tile 64 wins.'])
  const [pendingModal, setPendingModal] = useState(null)
  const [chanceTimeActor, setChanceTimeActor] = useState(null)
  const [rouletteSession, setRouletteSession] = useState(null) // { spaceType, player }
  const [itemMinigameSession, setItemMinigameSession] = useState(null) // { player, isTrailing }
  const [boardCoins, setBoardCoins] = useState([]) // [{ tileId, value }]
  const [shopSession, setShopSession] = useState(null)
  const [diceSession, setDiceSession] = useState(null)
  const [itemPicker, setItemPicker] = useState(null)
  const [activeMinigame, setActiveMinigame] = useState(null)
  const [winnerId, setWinnerId] = useState(null)

  const [muted, setMutedState] = useState(() => isMuted())
  const [cameraMode, setCameraMode] = useState(() => loadInitialCameraMode())
  const [slidingTokenId, setSlidingTokenId] = useState(null)
  const [coinPopups, setCoinPopups] = useState([])
  const [itemBanner, setItemBanner] = useState(null)
  const [fxEvent, setFxEvent] = useState(null)

  const playersRef = useRef(players)
  const currentTurnRef = useRef(currentTurn)
  const boardFlippedRef = useRef(boardFlippedRounds)
  const boardCoinsRef = useRef(boardCoins)
  const gameRunIdRef = useRef(1)
  const lastMinigameIdRef = useRef(null)
  const popupIdRef = useRef(1)
  const bannerTimerRef = useRef(null)

  useEffect(() => {
    playersRef.current = players
  }, [players])

  useEffect(() => {
    currentTurnRef.current = currentTurn
  }, [currentTurn])

  useEffect(() => {
    boardFlippedRef.current = boardFlippedRounds
  }, [boardFlippedRounds])

  useEffect(() => {
    boardCoinsRef.current = boardCoins
  }, [boardCoins])

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current)
    }
  }, [])

  const currentPlayer = players[currentTurn]
  const boardFlipped = boardFlippedRounds > 0
  const snakesShopItems = useMemo(() => getShopItemsForMode('snakes'), [])

  const pushLog = useCallback((message) => {
    setToast(message)
    setLogs((prev) => [message, ...prev].slice(0, 6))
  }, [])

  const spawnCoinPopup = useCallback((playerId, delta, playSfx = true) => {
    if (!delta) return
    if (playSfx) {
      if (delta > 0) coinGain()
      else coinLose()
    }
    const id = popupIdRef.current
    popupIdRef.current += 1
    setCoinPopups((prev) => [...prev, { id, playerId, delta }])
    setTimeout(() => {
      setCoinPopups((prev) => prev.filter((p) => p.id !== id))
    }, 1050)
  }, [])

  const triggerFx = useCallback((tileId, color, shake = 0, count = 16) => {
    const id = popupIdRef.current
    popupIdRef.current += 1
    setFxEvent({ id, tileId, color, shake, count })
  }, [])

  const showItemBanner = useCallback(({ itemId, player, headline, sub }) => {
    itemUse()
    const id = popupIdRef.current
    popupIdRef.current += 1
    setItemBanner({ id, itemId, player, headline, sub })
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current)
    bannerTimerRef.current = setTimeout(() => {
      setItemBanner((curr) => (curr?.id === id ? null : curr))
    }, 1520)
  }, [])

  const handleToggleCamera = useCallback(() => {
    setCameraMode((prev) => {
      const next = prev === 'follow' ? 'overview' : 'follow'
      try {
        window.localStorage.setItem(CAMERA_MODE_KEY, next)
      } catch {
        // Ignore storage errors
      }
      return next
    })
  }, [])

  const pickNextMinigame = useCallback(() => {
    const candidates = getMinigamePool({ mode: 'snakes', excludeId: lastMinigameIdRef.current })
    const picked = candidates[Math.floor(Math.random() * candidates.length)]
    lastMinigameIdRef.current = picked.id
    return picked
  }, [])

  const advanceTurn = useCallback(
    (nextPlayersSnapshot) => {
      const baseList = nextPlayersSnapshot || playersRef.current
      // Clear turn-scoped Golden Boot on the player who just finished their turn
      const list = baseList.map((p, idx) =>
        idx === currentTurnRef.current && p.goldenBoot
          ? { ...p, goldenBoot: false }
          : p,
      )
      setPlayers(list)
      playersRef.current = list

      const finished = list.find((p) => p.position >= TOTAL_TILES)
      if (finished) {
        setWinnerId(finished.id)
        setPhase('finished')
        return
      }

      const nextIndex = (currentTurnRef.current + 1) % list.length
      setActiveDiceMode('normal')
      setRollSumPop(null)

      if (nextIndex === 0) {
        const chosenMinigame = pickNextMinigame()
        setActiveMinigame(chosenMinigame)
        setPhase('minigame')
        return
      }

      setCurrentTurn(nextIndex)
      setPhase('idle')
    },
    [pickNextMinigame],
  )

  const handleMinigameComplete = useCallback(
    (payoutMap, podium) => {
      const updated = playersRef.current.map((p) => ({
        ...p,
        coins: p.coins + (payoutMap[p.id] || 0),
      }))
      setPlayers(updated)
      playersRef.current = updated

      let playedChime = false
      for (const p of updated) {
        const gain = payoutMap[p.id] || 0
        if (gain > 0) {
          spawnCoinPopup(p.id, gain, !playedChime)
          playedChime = true
        }
      }

      const topEntry = podium?.[0]
      const topPlayer = updated.find((p) => p.id === topEntry?.playerId)
      if (topPlayer && activeMinigame) {
        pushLog(
          `${topPlayer.name} won ${activeMinigame.name} (+${topEntry.coins} coins).`,
        )
      }

      setActiveMinigame(null)
      setRound((r) => r + 1)
      setBoardFlippedRounds((f) => Math.max(0, f - 1))
      setCurrentTurn(0)
      setActiveDiceMode('normal')
      setRollSumPop(null)
      setPhase('idle')
    },
    [activeMinigame, pushLog, spawnCoinPopup],
  )

  const consumePlayerItem = useCallback((playerIdx, itemId) => {
    const updated = playersRef.current.map((p, idx) => {
      if (idx !== playerIdx) return p
      const removeIdx = p.items.indexOf(itemId)
      if (removeIdx === -1) return p
      const nextItems = [...p.items]
      nextItems.splice(removeIdx, 1)
      return { ...p, items: nextItems }
    })
    setPlayers(updated)
    playersRef.current = updated
    return updated
  }, [])

  const applyCursedDice = useCallback(
    (actorIdx, targetId) => {
      const afterConsume = consumePlayerItem(actorIdx, 'cursedDice')
      const actor = afterConsume[actorIdx]
      const target = afterConsume.find((p) => p.id === targetId)
      if (!target) return

      const updated = afterConsume.map((p) =>
        p.id === targetId ? { ...p, cursed: true } : p,
      )
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'cursedDice',
        player: actor,
        headline: `${actor.name} used Cursed Dice!`,
        sub: `${target.name} is locked to 1–3 next turn`,
      })
      pushLog(`${actor.name} cursed ${target.name} (1–3 next roll).`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const applySwapPipe = useCallback(
    (actorIdx, targetId) => {
      const afterConsume = consumePlayerItem(actorIdx, 'swapPipe')
      const actor = afterConsume[actorIdx]
      const target = afterConsume.find((p) => p.id === targetId)
      if (!target) return

      const actorPos = actor.position
      const targetPos = target.position

      const updated = afterConsume.map((p) => {
        if (p.id === actor.id) return { ...p, position: targetPos }
        if (p.id === target.id) return { ...p, position: actorPos }
        return p
      })
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'swapPipe',
        player: actor,
        headline: `${actor.name} used Swap Pipe!`,
        sub: `Swapped Tile ${actorPos} ↔ Tile ${targetPos} with ${target.name}`,
      })
      pushLog(
        `${actor.name} used Swap Pipe with ${target.name} (Tile ${actorPos} ↔ ${targetPos}).`,
      )
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const applyCoinMagnet = useCallback(
    (actorIdx, targetId) => {
      const afterConsume = consumePlayerItem(actorIdx, 'coinMagnet')
      const actor = afterConsume[actorIdx]
      const target = afterConsume.find((p) => p.id === targetId)
      if (!target) return

      const stolen = Math.min(5, target.coins)
      const updated = afterConsume.map((p) => {
        if (p.id === actor.id) return { ...p, coins: p.coins + stolen }
        if (p.id === target.id) return { ...p, coins: p.coins - stolen }
        return p
      })
      setPlayers(updated)
      playersRef.current = updated
      if (stolen > 0) {
        spawnCoinPopup(actor.id, stolen, true)
        spawnCoinPopup(target.id, -stolen, false)
      }
      showItemBanner({
        itemId: 'coinMagnet',
        player: actor,
        headline: `${actor.name} used Coin Magnet!`,
        sub:
          stolen > 0
            ? `Stole ${stolen} coins from ${target.name}`
            : `${target.name} had 0 coins to steal`,
      })
      pushLog(`${actor.name} stole ${stolen} coins from ${target.name}.`)
    },
    [consumePlayerItem, spawnCoinPopup, showItemBanner, pushLog],
  )

  const activateGoldenBoot = useCallback(
    (actorIdx) => {
      const afterConsume = consumePlayerItem(actorIdx, 'goldenBoot')
      const actor = afterConsume[actorIdx]
      const updated = afterConsume.map((p, idx) =>
        idx === actorIdx ? { ...p, goldenBoot: true } : p,
      )
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'goldenBoot',
        player: actor,
        headline: `${actor.name} armed Golden Boot!`,
        sub: 'Next coin bonus this turn is 2×',
      })
      pushLog(`${actor.name} armed Golden Boot (2× next coin bonus).`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const activateLadderBoost = useCallback(
    (actorIdx) => {
      const afterConsume = consumePlayerItem(actorIdx, 'ladderBoost')
      const actor = afterConsume[actorIdx]
      const updated = afterConsume.map((p, idx) =>
        idx === actorIdx ? { ...p, ladderBoost: true } : p,
      )
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'ladderBoost',
        player: actor,
        headline: `${actor.name} armed Ladder Boost!`,
        sub: '+4 bonus tiles after next ladder climb',
      })
      pushLog(`${actor.name} armed Ladder Boost (+4 after next ladder).`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const activateBoardFlipper = useCallback(
    (actorIdx) => {
      const afterConsume = consumePlayerItem(actorIdx, 'boardFlipper')
      const actor = afterConsume[actorIdx]
      setBoardFlippedRounds((prev) => (prev > 0 ? 0 : 1))
      showItemBanner({
        itemId: 'boardFlipper',
        player: actor,
        headline: `${actor.name} used Board Flipper!`,
        sub: 'Snakes & Ladders swapped roles for 1 round',
      })
      pushLog(`${actor.name} flipped Snakes & Ladders for 1 round!`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const openShopForPlayer = useCallback((actor, tileNumber) => {
    return new Promise((resolve) => {
      setPhase('shop')
      setShopSession({ player: actor, tileNumber, resolve })
    })
  }, [])

  const openDiceOverlay = useCallback((config) => {
    return new Promise((resolve) => {
      setDiceSession({ ...config, resolve })
    })
  }, [])

  const handleDiceOverlayComplete = useCallback(
    (finalDice) => {
      if (!diceSession) return
      const { resolve } = diceSession
      setDiceSession(null)
      resolve(finalDice)
    },
    [diceSession],
  )

  const handleShopBuy = useCallback(
    (item) => {
      if (!shopSession) return
      const { player, resolve } = shopSession
      const updated = playersRef.current.map((p) => {
        if (p.id !== player.id) return p
        return {
          ...p,
          coins: Math.max(0, p.coins - item.price),
          items: [...p.items, item.id],
        }
      })
      setPlayers(updated)
      playersRef.current = updated
      spawnCoinPopup(player.id, -item.price, false)
      pushLog(`${player.name} bought ${item.name} (-${item.price} coins).`)
      setShopSession(null)
      resolve()
    },
    [shopSession, spawnCoinPopup, pushLog],
  )

  const handleShopSkip = useCallback(() => {
    if (!shopSession) return
    const { player, resolve } = shopSession
    pushLog(`${player.name} skipped the Item Shop.`)
    setShopSession(null)
    resolve()
  }, [shopSession, pushLog])

  const spawnCoinShower = useCallback(
    (count = 9, value = 3) => {
      const existing = new Set(boardCoinsRef.current.map((c) => c.tileId))
      const validTiles = []
      for (let t = 2; t <= TOTAL_TILES - 1; t += 1) {
        if (!existing.has(t)) validTiles.push(t)
      }
      validTiles.sort(() => Math.random() - 0.5)
      const added = validTiles.slice(0, count).map((tileId) => ({
        tileId,
        value,
      }))
      const next = [...boardCoinsRef.current, ...added]
      setBoardCoins(next)
      boardCoinsRef.current = next
      coinGain()
      pushLog('Coin Shower! Spinning gold coins scattered on the board!')
    },
    [pushLog],
  )

  const awardRandomItemOrCoins = useCallback(
    (playerIdx, list) => {
      const actor = list[playerIdx]
      if (!actor) return { updated: list, summary: '' }

      const sorted = [...list].sort((a, b) => b.position - a.position)
      const rank = sorted.findIndex((p) => p.id === actor.id) + 1
      const isTrailing = rank >= Math.max(3, Math.ceil(list.length / 2) + 1)

      if (actor.items.length >= MAX_ITEMS_PER_PLAYER) {
        const updated = list.map((p, idx) =>
          idx === playerIdx ? { ...p, coins: p.coins + 6 } : p,
        )
        spawnCoinPopup(actor.id, 6, true)
        showItemBanner({
          itemId: 'goldenBoot',
          player: actor,
          headline: `${actor.name}'s bag is full (+6 coins)!`,
          sub: 'Converted overflow item into coins',
        })
        return {
          updated,
          summary: `${actor.name}'s bag is full (3/3) — converted to +6 coins!`,
        }
      }

      const gift = pickRandomModeItem('snakes', isTrailing)
      if (!gift) return { updated: list, summary: '' }

      const updated = list.map((p, idx) =>
        idx === playerIdx ? { ...p, items: [...p.items, gift.id] } : p,
      )
      showItemBanner({
        itemId: gift.id,
        player: actor,
        headline: `${actor.name} won ${gift.name}!`,
        sub: 'Added to Item Bag',
      })
      return {
        updated,
        summary: `${actor.name} won ${gift.name}!`,
      }
    },
    [spawnCoinPopup, showItemBanner],
  )

  const handleRouletteComplete = useCallback(
    (outcome) => {
      if (!rouletteSession || !outcome) return
      const { player } = rouletteSession
      const effect = outcome.effect
      const prevCoins = Object.fromEntries(
        playersRef.current.map((p) => [p.id, p.coins]),
      )

      let updated = playersRef.current.map((p) => ({
        ...p,
        items: [...p.items],
      }))
      const actorIdx = updated.findIndex((p) => p.id === player.id)
      let logMsg = `${player.name}: ${outcome.title}`

      if (actorIdx !== -1) {
        const actor = updated[actorIdx]
        if (effect.kind === 'coins') {
          const gain =
            effect.amount > 0 && actor.goldenBoot
              ? effect.amount * 2
              : effect.amount
          if (effect.amount > 0 && actor.goldenBoot) actor.goldenBoot = false
          actor.coins = Math.max(0, actor.coins + gain)
          logMsg = `${actor.name}: ${gain >= 0 ? '+' : ''}${gain} coins!`
        } else if (effect.kind === 'grantRandomItem') {
          const res = awardRandomItemOrCoins(actorIdx, updated)
          updated = res.updated
          logMsg = res.summary
        } else if (effect.kind === 'loseItem') {
          if (actor.items.length > 0) {
            const idx = Math.floor(Math.random() * actor.items.length)
            const [lostId] = actor.items.splice(idx, 1)
            logMsg = `${actor.name} lost ${SHOP_ITEMS[lostId]?.name || lostId}!`
          } else {
            actor.coins = Math.max(0, actor.coins + (effect.fallbackCoins || -3))
            logMsg = `${actor.name} had no items (${effect.fallbackCoins || -3} coins).`
          }
        } else if (effect.kind === 'move') {
          actor.position = Math.max(
            1,
            Math.min(TOTAL_TILES, actor.position + effect.delta),
          )
          stepHop(2)
          logMsg = `${actor.name} moved to Tile ${actor.position}!`
        }
      }

      for (const p of updated) {
        const delta = p.coins - (prevCoins[p.id] ?? p.coins)
        if (delta !== 0) spawnCoinPopup(p.id, delta, false)
      }

      setPlayers(updated)
      playersRef.current = updated
      setRouletteSession(null)
      pushLog(logMsg)
      advanceTurn(updated)
    },
    [rouletteSession, awardRandomItemOrCoins, spawnCoinPopup, pushLog, advanceTurn],
  )

  const handleItemMinigameComplete = useCallback(
    ({ wonItemId, bonusCoins, summary }) => {
      if (!itemMinigameSession) return
      const { player } = itemMinigameSession
      const updated = playersRef.current.map((p) => {
        if (p.id !== player.id) return p
        return {
          ...p,
          coins: p.coins + (bonusCoins || 0),
          items: wonItemId ? [...p.items, wonItemId] : p.items,
        }
      })

      if (bonusCoins > 0) {
        spawnCoinPopup(player.id, bonusCoins, false)
      }

      if (wonItemId) {
        const item = SHOP_ITEMS[wonItemId]
        showItemBanner({
          itemId: wonItemId,
          player,
          headline: `${player.name} won ${item?.name || wonItemId}!`,
          sub: 'Added to Item Bag',
        })
      } else if (bonusCoins === 6) {
        showItemBanner({
          itemId: 'goldenBoot',
          player,
          headline: `${player.name}'s bag is full (+6 coins)!`,
          sub: 'Item converted into bonus coins',
        })
      }

      setPlayers(updated)
      playersRef.current = updated
      setItemMinigameSession(null)
      pushLog(summary)
      advanceTurn(updated)
    },
    [itemMinigameSession, spawnCoinPopup, showItemBanner, pushLog, advanceTurn],
  )

  const handleChanceTimeComplete = useCallback(
    ({ leftPlayer, action, rightPlayer }) => {
      const prevCoins = Object.fromEntries(
        playersRef.current.map((p) => [p.id, p.coins]),
      )
      const updated = playersRef.current.map((p) => ({
        ...p,
        items: [...p.items],
      }))

      const left = updated.find((p) => p.id === leftPlayer.id)
      const right = updated.find((p) => p.id === rightPlayer.id)
      let summary = `${leftPlayer.name} → ${action.label} → ${rightPlayer.name}`

      if (left && right) {
        if (action.id === 'give5' || action.id === 'give10') {
          const cap = action.id === 'give5' ? 5 : 10
          const amt = Math.min(cap, left.coins)
          left.coins -= amt
          right.coins += amt
          summary = `${left.name} gave ${amt} coins to ${right.name}!`
        } else if (action.id === 'giveAllCoins') {
          const amt = left.coins
          left.coins = 0
          right.coins += amt
          summary = `${left.name} gave ALL ${amt} coins to ${right.name}!`
        } else if (action.id === 'swapCoins') {
          const tmp = left.coins
          left.coins = right.coins
          right.coins = tmp
          summary = `${left.name} & ${right.name} swapped coin totals!`
        } else if (action.id === 'giveItem') {
          if (left.items.length > 0 && right.items.length < MAX_ITEMS_PER_PLAYER) {
            const idx = Math.floor(Math.random() * left.items.length)
            const [moved] = left.items.splice(idx, 1)
            right.items.push(moved)
            itemUse()
            summary = `${left.name} gave ${SHOP_ITEMS[moved]?.name || moved} to ${right.name}!`
          } else {
            const amt = Math.min(5, left.coins)
            left.coins -= amt
            right.coins += amt
            summary = `${left.name} paid ${amt} coins to ${right.name} instead of an item!`
          }
        } else if (action.id === 'giveAllItems') {
          if (left.items.length === 0) {
            const amt = Math.min(5, left.coins)
            left.coins -= amt
            right.coins += amt
            summary = `${left.name} had no items — gave ${amt} coins to ${right.name}!`
          } else {
            let transferred = 0
            let overflowCoins = 0
            while (left.items.length > 0) {
              const moved = left.items.shift()
              if (right.items.length < MAX_ITEMS_PER_PLAYER) {
                right.items.push(moved)
                transferred += 1
              } else {
                overflowCoins += 5
              }
            }
            if (overflowCoins > 0) {
              right.coins += overflowCoins
            }
            itemUse()
            summary = `${left.name} gave ${transferred} item(s)${overflowCoins > 0 ? ` + ${overflowCoins} overflow coins` : ''} to ${right.name}!`
          }
        } else if (action.id === 'swapPositions') {
          const tmp = left.position
          left.position = right.position
          right.position = tmp
          itemUse()
          summary = `${left.name} & ${right.name} swapped board tiles (${right.position} ↔ ${left.position})!`
        }
      }

      let sfxPlayed = false
      for (const p of updated) {
        const delta = p.coins - (prevCoins[p.id] ?? p.coins)
        if (delta !== 0) {
          spawnCoinPopup(p.id, delta, !sfxPlayed)
          sfxPlayed = true
        }
      }

      setPlayers(updated)
      playersRef.current = updated
      setChanceTimeActor(null)
      pushLog(summary)
      advanceTurn(updated)
    },
    [spawnCoinPopup, pushLog, advanceTurn],
  )

  const prepareSpecialModal = useCallback((spaceType, actor, allPlayers) => {
    const outcome = pickWeightedOutcome(spaceType)
    if (!outcome) return null

    let chanceReels = null
    let targetPlayerId = null
    let summary = outcome.title

    if (spaceType === 'chanceTime') {
      const others = allPlayers.filter((p) => p.id !== actor.id)
      const target =
        actor.type === 'cpu'
          ? chooseCpuTarget(actor, allPlayers, actor.difficulty, 'swap')
          : others[Math.floor(Math.random() * Math.max(1, others.length))]

      if (target) {
        targetPlayerId = target.id
        chanceReels = {
          playerA: actor,
          playerB: target,
          actionLabel: outcome.reelAction || outcome.title,
        }
        if (outcome.effect.kind === 'chanceTransferCoins') {
          summary = `${target.name} gives up to ${outcome.effect.amount} coins to ${actor.name}.`
        } else if (outcome.effect.kind === 'chanceSwapAllCoins') {
          summary = `${actor.name} (${actor.coins}) and ${target.name} (${target.coins}) swap all coins.`
        } else if (outcome.effect.kind === 'chanceSwapPositions') {
          summary = `${actor.name} (Tile ${actor.position}) and ${target.name} (Tile ${target.position}) swap tiles.`
        }
      }
    } else if (outcome.effect.kind === 'coins') {
      const sign = outcome.effect.amount >= 0 ? '+' : ''
      summary = `${actor.name}: ${sign}${outcome.effect.amount} coins`
    } else if (outcome.effect.kind === 'grantItem') {
      const item = SHOP_ITEMS[outcome.effect.itemId]
      summary = `${actor.name} received ${item?.name || 'an item'}.`
    } else if (outcome.effect.kind === 'grantRandomItem') {
      summary =
        actor.items.length >= MAX_ITEMS_PER_PLAYER
          ? `${actor.name}'s bag is full (3/3) — +6 coins!`
          : `${actor.name} wins a free random item!`
    } else if (outcome.effect.kind === 'coinShower') {
      summary = 'Spinning gold coins rain across the 3D board!'
    } else if (outcome.effect.kind === 'loseItem') {
      if (actor.items.length > 0) {
        const lostId = actor.items[Math.floor(Math.random() * actor.items.length)]
        const lostItem = SHOP_ITEMS[lostId]
        summary = `${actor.name} lost ${lostItem?.name || 'an item'}.`
      } else {
        summary = `Empty bag — ${actor.name} loses ${Math.abs(outcome.effect.fallbackCoins)} coins.`
      }
    } else if (outcome.effect.kind === 'move') {
      const dest = Math.max(
        1,
        Math.min(TOTAL_TILES, actor.position + outcome.effect.delta),
      )
      summary = `${actor.name} moves to Tile ${dest}.`
    } else if (outcome.effect.kind === 'allCoins') {
      summary = `Every player gains +${outcome.effect.amount} coins.`
    } else if (outcome.effect.kind === 'toggleFlipBoard') {
      summary = 'Snakes & Ladders flip roles for the next round.'
    } else if (outcome.effect.kind === 'bowserRevolution') {
      const total = allPlayers.reduce((sum, p) => sum + p.coins, 0)
      const split = Math.floor(total / allPlayers.length)
      summary = `Coins pooled — everyone now has ${split} coins.`
    } else if (outcome.effect.kind === 'giveToLastPlace') {
      const others = allPlayers.filter((p) => p.id !== actor.id)
      const last = [...others].sort((a, b) => a.position - b.position)[0]
      if (last) {
        targetPlayerId = last.id
        summary = `${actor.name} gives up to ${outcome.effect.amount} coins to ${last.name}.`
      }
    }

    return {
      spaceType,
      outcome,
      summary,
      chanceReels,
      targetPlayerId,
      player: actor,
    }
  }, [])

  const applyModalOutcome = useCallback(() => {
    if (!pendingModal) return
    const { outcome, targetPlayerId, player, summary } = pendingModal
    const effect = outcome.effect

    const prevCoinsById = Object.fromEntries(
      playersRef.current.map((p) => [p.id, p.coins]),
    )

    let updatedPlayers = playersRef.current.map((p) => ({
      ...p,
      items: [...p.items],
    }))
    const actorIdx = updatedPlayers.findIndex((p) => p.id === player.id)

    if (actorIdx !== -1) {
      const actor = updatedPlayers[actorIdx]

      if (effect.kind === 'coins') {
        const gain =
          effect.amount > 0 && actor.goldenBoot
            ? effect.amount * 2
            : effect.amount
        if (effect.amount > 0 && actor.goldenBoot) {
          actor.goldenBoot = false
        }
        actor.coins = Math.max(0, actor.coins + gain)
      } else if (effect.kind === 'grantItem') {
        if (actor.items.length < MAX_ITEMS_PER_PLAYER) {
          actor.items.push(effect.itemId)
          itemUse()
        } else {
          actor.coins += 6
        }
      } else if (effect.kind === 'grantRandomItem') {
        const res = awardRandomItemOrCoins(actorIdx, updatedPlayers)
        updatedPlayers = res.updated
        pushLog(res.summary)
      } else if (effect.kind === 'coinShower') {
        spawnCoinShower(effect.count || 9, effect.value || 3)
      } else if (effect.kind === 'loseItem') {
        if (actor.items.length > 0) {
          const idx = Math.floor(Math.random() * actor.items.length)
          actor.items.splice(idx, 1)
          coinLose()
        } else {
          actor.coins = Math.max(0, actor.coins + (effect.fallbackCoins || -3))
        }
      } else if (effect.kind === 'move') {
        actor.position = Math.max(
          1,
          Math.min(TOTAL_TILES, actor.position + effect.delta),
        )
        stepHop(2)
      } else if (effect.kind === 'allCoins') {
        updatedPlayers = updatedPlayers.map((p) => ({
          ...p,
          coins: Math.max(0, p.coins + effect.amount),
        }))
      } else if (effect.kind === 'toggleFlipBoard') {
        setBoardFlippedRounds((prev) => (prev > 0 ? 0 : effect.rounds || 1))
        itemUse()
      } else if (effect.kind === 'bowserRevolution') {
        const total = updatedPlayers.reduce((sum, p) => sum + p.coins, 0)
        const each = Math.floor(total / updatedPlayers.length)
        updatedPlayers = updatedPlayers.map((p) => ({ ...p, coins: each }))
      } else if (effect.kind === 'giveToLastPlace' && targetPlayerId) {
        const target = updatedPlayers.find((p) => p.id === targetPlayerId)
        if (target) {
          const gift = Math.min(actor.coins, effect.amount)
          actor.coins -= gift
          target.coins += gift
        }
      } else if (effect.kind === 'chanceTransferCoins' && targetPlayerId) {
        const target = updatedPlayers.find((p) => p.id === targetPlayerId)
        if (target) {
          const transfer = Math.min(target.coins, effect.amount)
          target.coins -= transfer
          actor.coins += transfer
        }
      } else if (effect.kind === 'chanceSwapAllCoins' && targetPlayerId) {
        const target = updatedPlayers.find((p) => p.id === targetPlayerId)
        if (target) {
          const temp = actor.coins
          actor.coins = target.coins
          target.coins = temp
        }
      } else if (effect.kind === 'chanceSwapPositions' && targetPlayerId) {
        const target = updatedPlayers.find((p) => p.id === targetPlayerId)
        if (target) {
          const temp = actor.position
          actor.position = target.position
          target.position = temp
          itemUse()
        }
      }
    }

    let sfxPlayed = false
    for (const p of updatedPlayers) {
      const delta = p.coins - (prevCoinsById[p.id] ?? p.coins)
      if (delta !== 0) {
        spawnCoinPopup(p.id, delta, !sfxPlayed)
        sfxPlayed = true
      }
    }

    setPlayers(updatedPlayers)
    playersRef.current = updatedPlayers
    setPendingModal(null)
    if (effect.kind !== 'grantRandomItem' && effect.kind !== 'coinShower') {
      pushLog(summary)
    }
    advanceTurn(updatedPlayers)
  }, [
    pendingModal,
    spawnCoinPopup,
    awardRandomItemOrCoins,
    spawnCoinShower,
    pushLog,
    advanceTurn,
  ])

  const executeRoll = useCallback(
    async ({ forcedDiceMode = null, exactRoll = null } = {}) => {
      if (phase !== 'idle') return
      const runId = gameRunIdRef.current
      const turnIdx = currentTurnRef.current
      const actor = playersRef.current[turnIdx]
      if (!actor) return

      const diceMode = forcedDiceMode || activeDiceMode
      const diceCount = exactRoll
        ? 1
        : diceMode === 'tripleDice'
          ? 3
          : diceMode === 'doubleDice'
            ? 2
            : 1
      const isDiceItem =
        diceMode === 'doubleDice' ||
        diceMode === 'tripleDice' ||
        Boolean(exactRoll)
      const maxDie = actor.cursed && !isDiceItem ? 3 : 6

      setPhase('rolling')
      setRollSumPop(null)

      const finalDice = await openDiceOverlay({
        player: actor,
        diceCount,
        maxDie,
        cursed: Boolean(actor.cursed && !isDiceItem),
        exactRoll,
      })

      if (gameRunIdRef.current !== runId) return

      const totalRoll = finalDice.reduce((sum, n) => sum + n, 0)
      setDiceDisplay(finalDice)

      if (finalDice.length > 1) {
        setRollSumPop(`${finalDice.join(' + ')} = ${totalRoll}`)
      }

      if (actor.cursed && !exactRoll) {
        const cleared = playersRef.current.map((p, idx) =>
          idx === turnIdx ? { ...p, cursed: false } : p,
        )
        setPlayers(cleared)
        playersRef.current = cleared
      }

      if (exactRoll) {
        showItemBanner({
          itemId: 'customDice',
          player: actor,
          headline: `${actor.name} used Custom Dice!`,
          sub: `Exact roll: ${exactRoll}`,
        })
        pushLog(`${actor.name} used Custom Dice for an exact ${exactRoll}.`)
      } else {
        pushLog(
          `${actor.name} rolled ${totalRoll}${finalDice.length > 1 ? ` (${finalDice.join(' + ')})` : ''}.`,
        )
      }

      setPhase('moving')

      let pos = playersRef.current[turnIdx].position
      const rawTarget = pos + totalRoll
      const forwardTarget = Math.min(TOTAL_TILES, rawTarget)
      const overshoot = Math.max(0, rawTarget - TOTAL_TILES)
      let stepIndex = 0

      const collectCoinIfAny = (tileNum) => {
        const hitCoin = boardCoinsRef.current.find((c) => c.tileId === tileNum)
        if (!hitCoin) return
        const remaining = boardCoinsRef.current.filter(
          (c) => c.tileId !== tileNum,
        )
        setBoardCoins(remaining)
        boardCoinsRef.current = remaining
        const hasBoot = Boolean(playersRef.current[turnIdx]?.goldenBoot)
        const gain = hasBoot ? hitCoin.value * 2 : hitCoin.value
        const collected = playersRef.current.map((p, idx) =>
          idx === turnIdx
            ? { ...p, coins: p.coins + gain, goldenBoot: false }
            : p,
        )
        setPlayers(collected)
        playersRef.current = collected
        spawnCoinPopup(actor.id, gain, true)
        pushLog(
          `${actor.name} picked up +${gain} coins on Tile ${tileNum}${hasBoot ? ' (2× Boot!)' : ''}!`,
        )
      }

      while (pos < forwardTarget) {
        if (gameRunIdRef.current !== runId) return
        pos += 1
        stepIndex += 1
        const nextPos = pos
        const stepped = playersRef.current.map((p, idx) =>
          idx === turnIdx ? { ...p, position: nextPos } : p,
        )
        setPlayers(stepped)
        playersRef.current = stepped
        stepHop(stepIndex - 1)
        collectCoinIfAny(nextPos)
        await sleep(240)

        if (gameRunIdRef.current !== runId) return

        if (SHOP_TILES.includes(nextPos)) {
          const latestActor = playersRef.current[turnIdx]
          await openShopForPlayer(latestActor, nextPos)
          if (gameRunIdRef.current !== runId) return
          setPhase('moving')
        }
      }

      // Exact-64 Bounce-Back rule: overshoot rebounds step-by-step from Tile 64
      if (overshoot > 0) {
        diceLand()
        triggerFx(TOTAL_TILES, 0xf59e0b, 0.65, 18)
        pushLog(`Overshot 64! ${actor.name} bounces back ${overshoot} tile${overshoot > 1 ? 's' : ''}...`)
        await sleep(260)

        for (let b = 0; b < overshoot; b += 1) {
          if (gameRunIdRef.current !== runId) return
          pos = Math.max(1, pos - 1)
          const backPos = pos
          const bounced = playersRef.current.map((p, idx) =>
            idx === turnIdx ? { ...p, position: backPos } : p,
          )
          setPlayers(bounced)
          playersRef.current = bounced
          stepHop(Math.max(0, overshoot - b))
          collectCoinIfAny(backPos)
          await sleep(225)
        }
        pushLog(`Overshot 64! Bounced back to Tile ${pos}.`)
      }

      if (gameRunIdRef.current !== runId) return

      if (pos === TOTAL_TILES && overshoot === 0) {
        ladderClimb()
        pushLog(`${actor.name} landed on Tile 64 and won!`)
        setWinnerId(actor.id)
        setPhase('finished')
        return
      }

      const activeConns = getActiveConnections(boardFlippedRef.current > 0)
      const ladder = activeConns.ladders.find((l) => l.from === pos)
      const snake = activeConns.snakes.find((s) => s.from === pos)

      if (ladder) {
        setPhase('sliding')
        setSlidingTokenId(actor.id)
        ladderClimb()
        pushLog(`${actor.name} climbed a ladder (${ladder.from} → ${ladder.to}).`)
        await sleep(160)
        if (gameRunIdRef.current !== runId) return
        pos = ladder.to
        const climbed = playersRef.current.map((p, idx) =>
          idx === turnIdx ? { ...p, position: pos } : p,
        )
        setPlayers(climbed)
        playersRef.current = climbed
        await sleep(600)
        triggerFx(pos, 0x3ecf8e, 0.25, 18)
        setSlidingTokenId(null)

        // Ladder Boost: +4 bonus tiles after ladder climb
        if (playersRef.current[turnIdx]?.ladderBoost && pos < TOTAL_TILES) {
          const boostCleared = playersRef.current.map((p, idx) =>
            idx === turnIdx ? { ...p, ladderBoost: false } : p,
          )
          setPlayers(boostCleared)
          playersRef.current = boostCleared
          showItemBanner({
            itemId: 'ladderBoost',
            player: actor,
            headline: `${actor.name}'s Ladder Boost!`,
            sub: 'Surging +4 bonus tiles!',
          })
          pushLog(`${actor.name}'s Ladder Boost adds +4 bonus tiles!`)
          const boostTarget = Math.min(TOTAL_TILES, pos + 4)
          let bStep = 0
          while (pos < boostTarget) {
            if (gameRunIdRef.current !== runId) return
            pos += 1
            bStep += 1
            const nextBoostPos = pos
            const boosted = playersRef.current.map((p, idx) =>
              idx === turnIdx ? { ...p, position: nextBoostPos } : p,
            )
            setPlayers(boosted)
            playersRef.current = boosted
            stepHop(bStep)
            await sleep(200)
          }
          if (pos >= TOTAL_TILES) {
            ladderClimb()
            pushLog(`${actor.name} reached Tile 64 with Ladder Boost and won!`)
            setWinnerId(actor.id)
            setPhase('finished')
            return
          }
        }
      } else if (snake) {
        const latestActor = playersRef.current[turnIdx]
        if (latestActor?.items.includes('snakeShield')) {
          consumePlayerItem(turnIdx, 'snakeShield')
          showItemBanner({
            itemId: 'snakeShield',
            player: actor,
            headline: `${actor.name}'s Snake Shield!`,
            sub: `Blocked the snake on Tile ${snake.from}`,
          })
          pushLog(
            `${actor.name}'s Snake Shield blocked the snake on Tile ${snake.from}!`,
          )
          await sleep(420)
        } else {
          setPhase('sliding')
          setSlidingTokenId(actor.id)
          snakeSlide()
          triggerFx(snake.from, 0xf26457, 0.75, 18)
          pushLog(`${actor.name} slid down a snake (${snake.from} → ${snake.to}).`)
          await sleep(160)
          if (gameRunIdRef.current !== runId) return
          pos = snake.to
          const slid = playersRef.current.map((p, idx) =>
            idx === turnIdx ? { ...p, position: pos } : p,
          )
          setPlayers(slid)
          playersRef.current = slid
          await sleep(600)
          setSlidingTokenId(null)
        }
      }

      if (gameRunIdRef.current !== runId) return

      const landedType = getTileType(pos)
      const currentList = playersRef.current
      const landedActor = currentList[turnIdx]

      if (landedType === 'blue') {
        const hasBoot = Boolean(landedActor?.goldenBoot)
        const bonus = hasBoot ? SPACE_COINS.blue * 2 : SPACE_COINS.blue
        const updated = currentList.map((p, idx) =>
          idx === turnIdx
            ? { ...p, coins: p.coins + bonus, goldenBoot: false }
            : p,
        )
        setPlayers(updated)
        playersRef.current = updated
        spawnCoinPopup(actor.id, bonus, true)
        pushLog(
          `${actor.name} landed on Blue (+${bonus} coins${hasBoot ? ' · 2× Golden Boot!' : ''}).`,
        )
        await sleep(300)
        if (gameRunIdRef.current !== runId) return
        advanceTurn(updated)
        return
      }

      if (landedType === 'red') {
        const updated = currentList.map((p, idx) =>
          idx === turnIdx
            ? { ...p, coins: Math.max(0, p.coins + SPACE_COINS.red) }
            : p,
        )
        setPlayers(updated)
        playersRef.current = updated
        spawnCoinPopup(actor.id, SPACE_COINS.red, true)
        pushLog(`${actor.name} landed on Red (${SPACE_COINS.red} coins).`)
        await sleep(300)
        if (gameRunIdRef.current !== runId) return
        advanceTurn(updated)
        return
      }

      if (landedType === 'item') {
        const sorted = [...currentList].sort((a, b) => b.position - a.position)
        const rank = sorted.findIndex((p) => p.id === landedActor.id) + 1
        const isTrailing = rank >= Math.max(3, Math.ceil(currentList.length / 2) + 1)
        setItemMinigameSession({ player: landedActor, isTrailing })
        setPhase('modal')
        return
      }

      if (landedType === 'lucky' || landedType === 'unlucky') {
        setRouletteSession({ spaceType: landedType, player: landedActor })
        setPhase('modal')
        return
      }

      if (landedType === 'chanceTime') {
        setChanceTimeActor(landedActor)
        setPhase('modal')
        return
      }

      if (landedType === 'event' || landedType === 'bowser') {
        if (landedType === 'bowser') {
          triggerFx(pos, 0xef4444, 0.8, 20)
        }
        const modalPayload = prepareSpecialModal(
          landedType,
          landedActor,
          currentList,
        )
        if (modalPayload) {
          setPendingModal(modalPayload)
          setPhase('modal')
          return
        }
      }

      advanceTurn(currentList)
    },
    [
      phase,
      activeDiceMode,
      openDiceOverlay,
      showItemBanner,
      pushLog,
      openShopForPlayer,
      consumePlayerItem,
      spawnCoinPopup,
      triggerFx,
      advanceTurn,
      prepareSpecialModal,
    ],
  )

  const handleUsePreRollItem = useCallback(
    (itemId) => {
      if (phase !== 'idle') return
      const turnIdx = currentTurnRef.current
      const actor = playersRef.current[turnIdx]
      if (!actor || !actor.items.includes(itemId)) return

      if (itemId === 'doubleDice' || itemId === 'tripleDice') {
        if (activeDiceMode !== 'normal') return
        const item = SHOP_ITEMS[itemId]
        consumePlayerItem(turnIdx, itemId)
        setActiveDiceMode(itemId)
        setDiceDisplay(itemId === 'tripleDice' ? ['?', '?', '?'] : ['?', '?'])
        showItemBanner({
          itemId,
          player: actor,
          headline: `${actor.name} armed ${item.name}!`,
          sub:
            itemId === 'tripleDice'
              ? 'Next roll uses 3 dice'
              : 'Next roll uses 2 dice',
        })
        pushLog(`${actor.name} activated ${item.name}.`)
        return
      }

      if (itemId === 'goldenBoot') {
        activateGoldenBoot(turnIdx)
        return
      }

      if (itemId === 'ladderBoost') {
        activateLadderBoost(turnIdx)
        return
      }

      if (itemId === 'boardFlipper') {
        activateBoardFlipper(turnIdx)
        return
      }

      if (
        itemId === 'customDice' ||
        itemId === 'cursedDice' ||
        itemId === 'swapPipe' ||
        itemId === 'coinMagnet'
      ) {
        setItemPicker({ kind: itemId })
      }
    },
    [
      phase,
      activeDiceMode,
      consumePlayerItem,
      showItemBanner,
      pushLog,
      activateGoldenBoot,
      activateLadderBoost,
      activateBoardFlipper,
    ],
  )

  // Keyboard shortcuts: Space to roll (human idle), C to toggle Follow/Overview camera
  useEffect(() => {
    function onKeyDown(e) {
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if (
        (e.key === 'c' || e.key === 'C') &&
        !e.repeat &&
        !diceSession &&
        phase !== 'minigame'
      ) {
        e.preventDefault()
        handleToggleCamera()
        return
      }

      if (
        e.code === 'Space' &&
        !e.repeat &&
        phase === 'idle' &&
        !itemPicker &&
        !diceSession &&
        currentPlayer?.type === 'human' &&
        tag !== 'BUTTON'
      ) {
        e.preventDefault()
        executeRoll()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, itemPicker, diceSession, currentPlayer, executeRoll, handleToggleCamera])

  // Automatic CPU turns
  useEffect(() => {
    if (phase !== 'idle') return undefined
    const actor = players[currentTurn]
    if (!actor || actor.type !== 'cpu') return undefined

    const delay = getCpuTurnDelay(actor.difficulty)
    const timer = setTimeout(() => {
      const activeConns = getActiveConnections(boardFlippedRef.current > 0)
      const cpuItem = chooseCpuItem(actor, playersRef.current, actor.difficulty, {
        goalTile: TOTAL_TILES,
        ladders: activeConns.ladders,
        snakes: activeConns.snakes,
      })

      if (!cpuItem) {
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'customDice' && cpuItem.customRoll) {
        consumePlayerItem(currentTurnRef.current, 'customDice')
        executeRoll({ exactRoll: cpuItem.customRoll })
        return
      }

      if (cpuItem.itemId === 'doubleDice' || cpuItem.itemId === 'tripleDice') {
        const item = SHOP_ITEMS[cpuItem.itemId]
        consumePlayerItem(currentTurnRef.current, cpuItem.itemId)
        setActiveDiceMode(cpuItem.itemId)
        showItemBanner({
          itemId: cpuItem.itemId,
          player: actor,
          headline: `${actor.name} armed ${item.name}!`,
          sub:
            cpuItem.itemId === 'tripleDice'
              ? 'Rolling 3 dice together'
              : 'Rolling 2 dice together',
        })
        pushLog(`${actor.name} activated ${item.name}.`)
        executeRoll({ forcedDiceMode: cpuItem.itemId })
        return
      }

      if (cpuItem.itemId === 'cursedDice' && cpuItem.targetId) {
        applyCursedDice(currentTurnRef.current, cpuItem.targetId)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'swapPipe' && cpuItem.targetId) {
        applySwapPipe(currentTurnRef.current, cpuItem.targetId)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'coinMagnet' && cpuItem.targetId) {
        applyCoinMagnet(currentTurnRef.current, cpuItem.targetId)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'goldenBoot') {
        activateGoldenBoot(currentTurnRef.current)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'ladderBoost') {
        activateLadderBoost(currentTurnRef.current)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'boardFlipper') {
        activateBoardFlipper(currentTurnRef.current)
        executeRoll()
        return
      }

      executeRoll()
    }, delay)

    return () => clearTimeout(timer)
  }, [
    phase,
    currentTurn,
    players,
    executeRoll,
    consumePlayerItem,
    showItemBanner,
    pushLog,
    applyCursedDice,
    applySwapPipe,
    applyCoinMagnet,
    activateGoldenBoot,
    activateLadderBoost,
    activateBoardFlipper,
  ])

  function handlePlayAgain() {
    gameRunIdRef.current += 1
    const fresh = createInitialPlayers(playerConfigs)
    setPlayers(fresh)
    playersRef.current = fresh
    setCurrentTurn(0)
    setRound(1)
    setPhase('idle')
    setDiceDisplay([1])
    setRollSumPop(null)
    setActiveDiceMode('normal')
    setBoardFlippedRounds(0)
    setPendingModal(null)
    setChanceTimeActor(null)
    setRouletteSession(null)
    setItemMinigameSession(null)
    setBoardCoins([])
    boardCoinsRef.current = []
    setShopSession(null)
    setDiceSession(null)
    setItemPicker(null)
    setActiveMinigame(null)
    setWinnerId(null)
    setSlidingTokenId(null)
    setCoinPopups([])
    setItemBanner(null)
    setToast('New match started — roll to begin.')
    setLogs(['Match restarted — first to Tile 64 wins.'])
  }

  function handleToggleMute() {
    const next = toggleMuted()
    setMutedState(next)
  }

  const standings = useMemo(() => {
    return [...players].sort((a, b) => {
      if (b.position !== a.position) return b.position - a.position
      return b.coins - a.coins
    })
  }, [players])

  const winner = players.find((p) => p.id === winnerId)
  const opponents = players.filter((p) => p.id !== currentPlayer?.id)

  return (
    <div className="game-page">
      <header className="game-topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onBackToMenu}
          >
            ← Menu
          </button>
          <div className="topbar-title">
            <SnakeIcon size={16} />
            <span>Snakes &amp; Ladders</span>
            <span className="round-pill tabular">Round {round}</span>
          </div>
        </div>

        <div className="topbar-right">
          {boardFlipped && <span className="flip-banner">Board Flipped</span>}
          <div className="turn-pill">
            <span
              className="player-dot"
              style={{ backgroundColor: currentPlayer?.color }}
            />
            <span>
              {currentPlayer?.name}
              {currentPlayer?.type === 'cpu' ? ' · CPU' : ''}
            </span>
          </div>
          <button
            type="button"
            className={`btn btn-ghost btn-sm camera-toggle-btn ${cameraMode === 'follow' ? 'is-25d' : ''}`}
            onClick={handleToggleCamera}
            title="Switch between Follow and Overview camera (Shortcut: C)"
          >
            {cameraMode === 'follow' ? 'Follow' : 'Overview'}
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-icon-only ${muted ? 'is-muted' : ''}`}
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
          </button>
          <FullscreenButton className="btn-icon-only" />
        </div>
      </header>

      <div className="game-layout">
        <section className="board-column" aria-label="3D Snakes and Ladders board">
          <div className="toast-bar" role="status" aria-live="polite">
            {toast}
          </div>

          <div
            className={`board-3d-frame ${boardFlipped ? 'board-3d-frame--flipped' : ''}`}
          >
            {itemBanner && (
              <div
                key={itemBanner.id}
                className="item-callout-banner"
                role="status"
              >
                <span className="item-callout-icon">
                  <ItemIcon itemId={itemBanner.itemId} size={18} />
                </span>
                <div className="item-callout-text">
                  <strong>{itemBanner.headline}</strong>
                  {itemBanner.sub && <span>{itemBanner.sub}</span>}
                </div>
              </div>
            )}

            <SnakesBoard3D
              players={players}
              activePlayerId={currentPlayer?.id}
              slidingPlayerId={slidingTokenId}
              boardFlipped={boardFlipped}
              cameraMode={cameraMode}
              boardCoins={boardCoins}
              theme={theme}
              fxEvent={fxEvent}
            />

            <span className="camera-hint-pill">
              {cameraMode === 'follow' ? 'Follow Cam' : 'Overview'} · Press C
            </span>
          </div>

          <details className="game-key">
            <summary>Space guide</summary>
            <div className="board-legend" aria-label="Space legend">
            <span className="legend-item legend--ladder">
              <LadderIcon size={12} /> Ladder
            </span>
            <span className="legend-item legend--snake">
              <SnakeIcon size={12} /> Snake
            </span>
            <span className="legend-item legend--blue">
              <CoinIcon size={12} /> +3
            </span>
            <span className="legend-item legend--red">
              <CurseIcon size={12} /> -3
            </span>
            <span className="legend-item legend--shop">
              <ShopIcon size={12} /> Shop
            </span>
            <span className="legend-item legend--item">
              <GiftIcon size={12} /> Item
            </span>
            <span className="legend-item legend--lucky">
              <LuckyIcon size={12} /> Lucky
            </span>
            <span className="legend-item legend--unlucky">
              <UnluckyIcon size={12} /> Unlucky
            </span>
            <span className="legend-item legend--event">
              <EventIcon size={12} /> Event
            </span>
            <span className="legend-item legend--chance">
              <ChanceIcon size={12} /> Chance
            </span>
            <span className="legend-item legend--bowser">
              <BowserIcon size={12} /> Chaos
            </span>
            </div>
          </details>
        </section>

        <aside className="hud-column">
          <div className="panel action-panel">
            <div className="dice-readout">
              <div
                className={`dice-tray ${currentPlayer?.cursed ? 'dice-tray--cursed' : ''}`}
              >
                {diceDisplay.map((val, idx) => (
                  <span
                    key={idx}
                    className={`die-face tabular ${currentPlayer?.cursed ? 'die-face--cursed' : ''}`}
                  >
                    {val}
                    {currentPlayer?.cursed && (
                      <span className="die-curse-cap">1–3</span>
                    )}
                  </span>
                ))}
              </div>

              <div className="turn-status">
                <div className="turn-status-name">
                  <span
                    className="player-dot"
                    style={{ backgroundColor: currentPlayer?.color }}
                  />
                  <strong>{currentPlayer?.name}</strong>
                  {currentPlayer?.cursed && (
                    <span className="curse-pill">
                      <CurseIcon size={11} /> 1–3
                    </span>
                  )}
                </div>
                {rollSumPop ? (
                  <span className="roll-sum-pop tabular">{rollSumPop}</span>
                ) : (
                  <span className="turn-status-sub">
                    {activeDiceMode === 'doubleDice'
                      ? 'Double Dice armed (2–12)'
                      : activeDiceMode === 'tripleDice'
                        ? 'Triple Dice armed (3–18)'
                        : currentPlayer?.type === 'cpu'
                          ? `CPU (${currentPlayer.difficulty}) playing...`
                          : currentPlayer?.cursed
                            ? 'Cursed roll (1–3)'
                            : 'Tap Roll or press Space'}
                  </span>
                )}
              </div>
            </div>

            <div className="preroll-items">
              <div className="preroll-items-header">
                <span>Item Bag</span>
                <span className="muted-tag tabular">
                  {currentPlayer?.items.length || 0} held
                </span>
              </div>
              {currentPlayer?.items.length > 0 ? (
                <div className="item-chips">
                  {currentPlayer.items.map((itemId, idx) => {
                    const item = SHOP_ITEMS[itemId]
                    const isPassive = itemId === 'snakeShield'
                    const canTap =
                      !isPassive &&
                      currentPlayer.type === 'human' &&
                      phase === 'idle' &&
                      (activeDiceMode === 'normal' ||
                        itemId === 'cursedDice' ||
                        itemId === 'swapPipe' ||
                        itemId === 'coinMagnet' ||
                        itemId === 'goldenBoot' ||
                        itemId === 'ladderBoost' ||
                        itemId === 'boardFlipper')

                    return (
                      <button
                        key={`${itemId}-${idx}`}
                        type="button"
                        className={`item-chip ${isPassive ? 'item-chip--passive' : ''}`}
                        disabled={!canTap}
                        onClick={() => handleUsePreRollItem(itemId)}
                        title={item?.description}
                      >
                        <ItemIcon itemId={itemId} size={13} />
                        <span>{item?.name || itemId}</span>
                        {isPassive && (
                          <span className="item-passive-tag">Auto</span>
                        )}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="preroll-empty">
                  Empty — pass Tile 18 or 46 to visit the Item Shop.
                </p>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-roll"
              disabled={phase !== 'idle' || currentPlayer?.type === 'cpu'}
              onClick={() => executeRoll()}
            >
              <DiceIcon size={18} />
              <span>
                {currentPlayer?.type === 'cpu'
                  ? `${currentPlayer.name} is playing...`
                  : phase === 'idle'
                    ? 'Roll Dice'
                    : phase === 'rolling'
                      ? 'Rolling...'
                      : 'Moving...'}
              </span>
            </button>
          </div>

          <div className="panel players-panel">
            <h2 className="hud-heading">Players</h2>
            <div className="hud-player-list">
              {players.map((p, idx) => {
                const isTurn = idx === currentTurn && phase !== 'finished'
                const hasShield = p.items.includes('snakeShield')
                const cardPopups = coinPopups.filter((pop) => pop.playerId === p.id)

                const groupedItems = []
                for (const id of p.items) {
                  const existing = groupedItems.find((entry) => entry.id === id)
                  if (existing) existing.count += 1
                  else groupedItems.push({ id, count: 1 })
                }

                return (
                  <div
                    key={p.id}
                    className={`hud-player-card ${isTurn ? 'is-active' : ''}`}
                  >
                    <div className="hud-player-top-row">
                      <div className="hud-player-left">
                        <span
                          className="hud-token"
                          style={{ backgroundColor: p.color }}
                        >
                          {idx + 1}
                        </span>
                        <div className="hud-player-info">
                          <div className="hud-player-name">
                            <span>{p.name}</span>
                            {p.type === 'cpu' && (
                              <span className="cpu-tag">{p.difficulty}</span>
                            )}
                            {p.cursed && (
                              <span className="curse-pill" title="Next roll 1–3">
                                <CurseIcon size={10} /> 1–3
                              </span>
                            )}
                            {hasShield && (
                              <span
                                className="shield-pill"
                                title="Snake Shield armed"
                              >
                                <ShieldIcon size={11} />
                              </span>
                            )}
                            {p.goldenBoot && (
                              <span
                                className="boot-pill"
                                title="Golden Boot active (2× next coin bonus)"
                              >
                                <BootIcon size={11} /> 2×
                              </span>
                            )}
                            {p.ladderBoost && (
                              <span
                                className="boost-pill"
                                title="Ladder Boost armed (+4 after ladder)"
                              >
                                <BoostIcon size={11} /> +4
                              </span>
                            )}
                          </div>
                          <div className="hud-player-meta tabular">
                            Tile {p.position}/{TOTAL_TILES}
                          </div>
                        </div>
                      </div>

                      <div className="hud-player-coins tabular">
                        <CoinIcon size={14} />
                        <span>{p.coins}</span>
                        {cardPopups.map((pop) => (
                          <span
                            key={pop.id}
                            className={`coin-float coin-float--hud tabular ${pop.delta > 0 ? 'is-gain' : 'is-loss'}`}
                          >
                            {pop.delta > 0 ? `+${pop.delta}` : pop.delta}
                          </span>
                        ))}
                      </div>
                    </div>

                    {groupedItems.length > 0 && (
                      <div className="hud-item-strip" aria-label={`${p.name} items`}>
                        {groupedItems.map(({ id, count }) => (
                          <span
                            key={id}
                            className="hud-item-badge"
                            title={`${SHOP_ITEMS[id]?.name || id}${count > 1 ? ` ×${count}` : ''}`}
                          >
                            <ItemIcon itemId={id} size={11} />
                            {count > 1 && (
                              <span className="hud-item-count tabular">
                                ×{count}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="panel log-panel">
            <h2 className="hud-heading">Activity</h2>
            <ul className="activity-log">
              {logs.map((entry, idx) => (
                <li key={idx}>{entry}</li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {diceSession && (
        <DiceOverlay
          session={diceSession}
          onComplete={handleDiceOverlayComplete}
        />
      )}

      {itemPicker && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card--picker modal-card--animate">
            <div className="modal-header">
              <span className="modal-badge">
                {itemPicker.kind === 'customDice' ? (
                  <TargetIcon size={14} />
                ) : itemPicker.kind === 'cursedDice' ? (
                  <CurseIcon size={14} />
                ) : itemPicker.kind === 'coinMagnet' ? (
                  <MagnetIcon size={14} />
                ) : (
                  <SwapIcon size={14} />
                )}
                <span>{SHOP_ITEMS[itemPicker.kind]?.name}</span>
              </span>
            </div>

            {itemPicker.kind === 'customDice' ? (
              <>
                <p className="shop-subtitle">Pick your exact roll (1–6):</p>
                <div className="custom-dice-grid">
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className="custom-die-btn tabular"
                      onClick={() => {
                        setItemPicker(null)
                        consumePlayerItem(currentTurnRef.current, 'customDice')
                        executeRoll({ exactRoll: num })
                      }}
                    >
                      {num}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="shop-subtitle">
                  {itemPicker.kind === 'cursedDice'
                    ? 'Choose an opponent to force into a 1–3 roll next turn:'
                    : itemPicker.kind === 'coinMagnet'
                      ? 'Choose an opponent to steal up to 5 coins from:'
                      : 'Choose an opponent to swap board tiles with:'}
                </p>
                <div className="target-list">
                  {opponents.map((opp) => (
                    <button
                      key={opp.id}
                      type="button"
                      className="target-row-btn"
                      onClick={() => {
                        const kind = itemPicker.kind
                        setItemPicker(null)
                        if (kind === 'cursedDice') {
                          applyCursedDice(currentTurnRef.current, opp.id)
                        } else if (kind === 'coinMagnet') {
                          applyCoinMagnet(currentTurnRef.current, opp.id)
                        } else {
                          applySwapPipe(currentTurnRef.current, opp.id)
                        }
                      }}
                    >
                      <span className="target-row-left">
                        <span
                          className="player-dot"
                          style={{ backgroundColor: opp.color }}
                        />
                        <span>{opp.name}</span>
                      </span>
                      <span className="target-row-meta tabular">
                        {itemPicker.kind === 'coinMagnet'
                          ? `${opp.coins} coins`
                          : `Tile ${opp.position}`}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-full"
              onClick={() => setItemPicker(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {shopSession && (
        <ShopModal
          player={shopSession.player}
          allPlayers={players}
          items={snakesShopItems}
          tileNumber={shopSession.tileNumber}
          onBuy={handleShopBuy}
          onSkip={handleShopSkip}
        />
      )}

      <SpaceEventModal event={pendingModal} onConfirm={applyModalOutcome} />

      {rouletteSession && (
        <RouletteWheelModal
          spaceType={rouletteSession.spaceType}
          player={rouletteSession.player}
          onComplete={handleRouletteComplete}
        />
      )}

      {itemMinigameSession && (
        <ItemMinigameModal
          mode="snakes"
          player={itemMinigameSession.player}
          isTrailing={itemMinigameSession.isTrailing}
          onComplete={handleItemMinigameComplete}
        />
      )}

      {chanceTimeActor && (
        <ChanceTimeModal
          actor={chanceTimeActor}
          players={players}
          onComplete={handleChanceTimeComplete}
        />
      )}

      {phase === 'minigame' && activeMinigame && (
        <MinigameHost
          round={round}
          players={players}
          minigame={activeMinigame}
          onComplete={handleMinigameComplete}
        />
      )}

      {phase === 'finished' && winner && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card modal-card--winner modal-card--animate">
            <div className="winner-crown">
              <CrownIcon size={38} />
            </div>
            <h2 className="winner-title">{winner.name} Wins!</h2>
            <p className="winner-subtitle tabular">
              Reached Tile 64 in Round {round} with {winner.coins} coins.
            </p>

            <div className="standings-list">
              {standings.map((p, idx) => (
                <div key={p.id} className="standing-row">
                  <span className="standing-rank tabular">#{idx + 1}</span>
                  <span
                    className="player-dot"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="standing-name">{p.name}</span>
                  <span className="standing-pos tabular">Tile {p.position}</span>
                  <span className="standing-coins tabular">
                    <CoinIcon size={13} /> {p.coins}
                  </span>
                </div>
              ))}
            </div>

            <div className="winner-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handlePlayAgain}
              >
                Play Again
              </button>
              <button
                type="button"
                className="btn btn-secondary"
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
