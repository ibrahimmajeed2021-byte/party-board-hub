import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ChanceTimeModal from '../../components/ChanceTimeModal'
import DiceOverlay from '../../components/DiceOverlay'
import FullscreenButton from '../../components/FullscreenButton'
import {
  BootIcon,
  BowserIcon,
  ChanceIcon,
  CoinIcon,
  CrownIcon,
  CurseIcon,
  DiceIcon,
  DoubleExitIcon,
  EventIcon,
  GiftIcon,
  ItemIcon,
  LuckyIcon,
  MagnetIcon,
  ShieldIcon,
  ShopIcon,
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
  chooseCpuTarget,
  chooseLudoCpuItem,
  chooseLudoCpuMove,
  getCpuTurnDelay,
} from '../../engine/cpuAI'
import {
  coinGain,
  coinLose,
  isMuted,
  itemUse,
  ladderClimb,
  snakeSlide,
  stepHop,
  toggleMuted,
} from '../../engine/sound'
import { getMinigamePool } from '../../minigames'
import {
  FINISH_PROGRESS,
  getLegalLudoMoves,
  getSeatsForPlayerCount,
  getTrackIndexForProgress,
  getTrackTileType,
  HOME_COLUMN_START,
  LUDO_SHOP_INDICES,
  SAFE_TRACK_INDICES,
  SEAT_CONFIG,
  TOKENS_PER_PLAYER,
  TRACK_LENGTH,
} from './ludoBoardData'
import LudoBoard3D from './LudoBoard3D'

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

function createInitialLudoPlayers(configs) {
  const seats = getSeatsForPlayerCount(configs.length)
  return configs.map((p, idx) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    type: p.type,
    difficulty: p.difficulty || 'normal',
    seat: seats[idx],
    tokens: [-1, -1, -1, -1],
    coins: STARTING_COINS,
    items: [],
    cursed: false,
    goldenBoot: false,
    safeShieldRounds: 0,
    doubleExit: false,
  }))
}

function getFinishedCount(player) {
  return player.tokens.filter((t) => t === FINISH_PROGRESS).length
}

function getTotalProgressScore(player) {
  return player.tokens.reduce((sum, t) => sum + (t < 0 ? 0 : t + 1), 0)
}

function getDefaultFocusToken(player) {
  if (!player) return 0
  let bestIdx = 0
  let bestProg = -2
  player.tokens.forEach((prog, idx) => {
    if (prog < FINISH_PROGRESS && prog > bestProg) {
      bestProg = prog
      bestIdx = idx
    }
  })
  return bestIdx
}

export default function LudoGame({
  playerConfigs,
  theme = 'obsidian',
  onBackToMenu,
}) {
  const [players, setPlayers] = useState(() =>
    createInitialLudoPlayers(playerConfigs),
  )
  const [currentTurn, setCurrentTurn] = useState(0)
  const [round, setRound] = useState(1)
  const [phase, setPhase] = useState('idle') // idle | rolling | selecting | moving | shop | modal | minigame | finished
  const [diceDisplay, setDiceDisplay] = useState([1])
  const [rollSumPop, setRollSumPop] = useState(null)
  const [activeDiceMode, setActiveDiceMode] = useState('normal')
  const [focusTokenIdx, setFocusTokenIdx] = useState(0)
  const [pendingSelection, setPendingSelection] = useState(null) // { moves, resolve }
  const [toast, setToast] = useState('Roll a 6 to launch a token from Home Yard.')
  const [logs, setLogs] = useState(['Ludo started — bring all 4 tokens home to win!'])
  const [pendingModal, setPendingModal] = useState(null)
  const [chanceTimeActor, setChanceTimeActor] = useState(null)
  const [rouletteSession, setRouletteSession] = useState(null) // { spaceType, player, movedTokenIdx }
  const [itemMinigameSession, setItemMinigameSession] = useState(null) // { player, isTrailing }
  const [boardCoins, setBoardCoins] = useState([]) // [{ tileId: outerTrackIdx, value }]
  const [shopSession, setShopSession] = useState(null)
  const [diceSession, setDiceSession] = useState(null)
  const [itemPicker, setItemPicker] = useState(null)
  const [activeMinigame, setActiveMinigame] = useState(null)
  const [winnerId, setWinnerId] = useState(null)

  const [muted, setMutedState] = useState(() => isMuted())
  const [cameraMode, setCameraMode] = useState(() => loadInitialCameraMode())
  const [coinPopups, setCoinPopups] = useState([])
  const [itemBanner, setItemBanner] = useState(null)
  const [fxEvent, setFxEvent] = useState(null)

  const playersRef = useRef(players)
  const currentTurnRef = useRef(currentTurn)
  const boardCoinsRef = useRef(boardCoins)
  const consecutiveSixesRef = useRef(0)
  const bonusRollPendingRef = useRef(false)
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
    boardCoinsRef.current = boardCoins
  }, [boardCoins])

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current)
    }
  }, [])

  const currentPlayer = players[currentTurn]
  const ludoShopItems = useMemo(() => getShopItemsForMode('ludo'), [])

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

  const triggerFx = useCallback((trackIdx, color, shake = 0, count = 16) => {
    const id = popupIdRef.current
    popupIdRef.current += 1
    setFxEvent({ id, trackIdx, color, shake, count })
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
    const candidates = getMinigamePool({ mode: 'ludo', excludeId: lastMinigameIdRef.current })
    const picked = candidates[Math.floor(Math.random() * candidates.length)]
    lastMinigameIdRef.current = picked.id
    return picked
  }, [])

  const finishTurnOrBonus = useCallback(
    (nextPlayersSnapshot, grantBonus = false) => {
      const list = nextPlayersSnapshot || playersRef.current
      const winner = list.find(
        (p) => getFinishedCount(p) >= TOKENS_PER_PLAYER,
      )
      if (winner) {
        setWinnerId(winner.id)
        setPhase('finished')
        return
      }

      setActiveDiceMode('normal')
      setRollSumPop(null)

      if (grantBonus) {
        bonusRollPendingRef.current = false
        setPhase('idle')
        return
      }

      // Clear turn-scoped Golden Boot when player's turn ends
      const cleaned = list.map((p, idx) =>
        idx === currentTurnRef.current && p.goldenBoot
          ? { ...p, goldenBoot: false }
          : p,
      )
      setPlayers(cleaned)
      playersRef.current = cleaned

      consecutiveSixesRef.current = 0
      bonusRollPendingRef.current = false

      const nextIndex = (currentTurnRef.current + 1) % cleaned.length
      if (nextIndex === 0) {
        const chosen = pickNextMinigame()
        setActiveMinigame(chosen)
        setPhase('minigame')
        return
      }

      setCurrentTurn(nextIndex)
      setFocusTokenIdx(getDefaultFocusToken(cleaned[nextIndex]))
      setPhase('idle')
    },
    [pickNextMinigame],
  )

  const handleMinigameComplete = useCallback(
    (payoutMap, podium) => {
      const updated = playersRef.current.map((p) => ({
        ...p,
        coins: p.coins + (payoutMap[p.id] || 0),
        safeShieldRounds: Math.max(0, (p.safeShieldRounds || 0) - 1),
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
      setCurrentTurn(0)
      setFocusTokenIdx(getDefaultFocusToken(updated[0]))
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

  const applyJinxToken = useCallback(
    (actorIdx, targetId) => {
      const afterConsume = consumePlayerItem(actorIdx, 'jinxToken')
      const actor = afterConsume[actorIdx]
      const target = afterConsume.find((p) => p.id === targetId)
      if (!target) return

      // Pick target's furthest active token on the outer track (0..50)
      let furthestIdx = -1
      let furthestProg = -1
      target.tokens.forEach((prog, idx) => {
        if (prog >= 0 && prog < HOME_COLUMN_START && prog > furthestProg) {
          furthestProg = prog
          furthestIdx = idx
        }
      })

      if (furthestIdx === -1) {
        pushLog(`${target.name} had no outer-track token to jinx!`)
        return
      }

      const knockedProg = furthestProg < 3 ? -1 : furthestProg - 3
      const updated = afterConsume.map((p) => {
        if (p.id !== target.id) return p
        const nextTokens = [...p.tokens]
        nextTokens[furthestIdx] = knockedProg
        return { ...p, tokens: nextTokens }
      })
      setPlayers(updated)
      playersRef.current = updated
      snakeSlide()
      showItemBanner({
        itemId: 'jinxToken',
        player: actor,
        headline: `${actor.name} used Jinx Token!`,
        sub:
          knockedProg === -1
            ? `Sent ${target.name}'s Token #${furthestIdx + 1} back to Yard!`
            : `Knocked ${target.name}'s Token #${furthestIdx + 1} back 3 spaces`,
      })
      pushLog(
        knockedProg === -1
          ? `${actor.name} jinxed ${target.name}'s Token #${furthestIdx + 1} back to Yard!`
          : `${actor.name} jinxed ${target.name}'s Token #${furthestIdx + 1} back 3 spaces.`,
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
        sub: 'Next coin gain this turn is 2×',
      })
      pushLog(`${actor.name} armed Golden Boot (2× next coin bonus).`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const activateSafeShield = useCallback(
    (actorIdx) => {
      const afterConsume = consumePlayerItem(actorIdx, 'safeShield')
      const actor = afterConsume[actorIdx]
      const updated = afterConsume.map((p, idx) =>
        idx === actorIdx ? { ...p, safeShieldRounds: 1 } : p,
      )
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'safeShield',
        player: actor,
        headline: `${actor.name} raised Safe Shield!`,
        sub: 'Tokens cannot be captured for 1 round',
      })
      pushLog(`${actor.name} activated Safe Shield for 1 full round!`)
    },
    [consumePlayerItem, showItemBanner, pushLog],
  )

  const activateDoubleExit = useCallback(
    (actorIdx) => {
      const afterConsume = consumePlayerItem(actorIdx, 'doubleExit')
      const actor = afterConsume[actorIdx]
      const updated = afterConsume.map((p, idx) =>
        idx === actorIdx ? { ...p, doubleExit: true } : p,
      )
      setPlayers(updated)
      playersRef.current = updated
      showItemBanner({
        itemId: 'doubleExit',
        player: actor,
        headline: `${actor.name} armed Double Exit!`,
        sub: 'Next 6 brings up to 2 tokens out at once',
      })
      pushLog(`${actor.name} armed Double Exit (2 tokens exit on next 6).`)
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

  const requestTokenChoice = useCallback((moves) => {
    return new Promise((resolve) => {
      setPhase('selecting')
      setPendingSelection({ moves, resolve })
    })
  }, [])

  const handleSelectToken = useCallback(
    (tokenIdx) => {
      if (!pendingSelection) return
      const chosen = pendingSelection.moves.find((m) => m.tokenIdx === tokenIdx)
      if (!chosen) return
      const { resolve } = pendingSelection
      setPendingSelection(null)
      resolve(chosen)
    },
    [pendingSelection],
  )

  const spawnCoinShower = useCallback(
    (count = 9, value = 3) => {
      const existing = new Set(boardCoinsRef.current.map((c) => c.tileId))
      const excluded = new Set([0, 13, 26, 39, ...LUDO_SHOP_INDICES])
      const validTiles = []
      for (let t = 0; t < TRACK_LENGTH; t += 1) {
        if (!existing.has(t) && !excluded.has(t)) validTiles.push(t)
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
      pushLog('Coin Shower! Spinning gold coins scattered on the outer track!')
    },
    [pushLog],
  )

  const awardRandomItemOrCoins = useCallback(
    (playerIdx, list) => {
      const actor = list[playerIdx]
      if (!actor) return { updated: list, summary: '' }

      const sorted = [...list].sort(
        (a, b) => getTotalProgressScore(b) - getTotalProgressScore(a),
      )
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

      const gift = pickRandomModeItem('ludo', isTrailing)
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
      const { player, movedTokenIdx } = rouletteSession
      const effect = outcome.effect
      const prevCoins = Object.fromEntries(
        playersRef.current.map((p) => [p.id, p.coins]),
      )

      let updated = playersRef.current.map((p) => ({
        ...p,
        items: [...p.items],
        tokens: [...p.tokens],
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
        } else if (effect.kind === 'move' && movedTokenIdx !== undefined) {
          const curr = actor.tokens[movedTokenIdx]
          if (curr >= 0 && curr < FINISH_PROGRESS) {
            actor.tokens[movedTokenIdx] = Math.max(
              0,
              Math.min(HOME_COLUMN_START - 1, curr + effect.delta),
            )
            stepHop(2)
            logMsg = `${actor.name}'s Token #${movedTokenIdx + 1} shifted ${effect.delta > 0 ? '+' : ''}${effect.delta}!`
          }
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
      finishTurnOrBonus(updated, bonusRollPendingRef.current)
    },
    [
      rouletteSession,
      awardRandomItemOrCoins,
      spawnCoinPopup,
      pushLog,
      finishTurnOrBonus,
    ],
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
      finishTurnOrBonus(updated, bonusRollPendingRef.current)
    },
    [
      itemMinigameSession,
      spawnCoinPopup,
      showItemBanner,
      pushLog,
      finishTurnOrBonus,
    ],
  )

  const handleChanceTimeComplete = useCallback(
    ({ leftPlayer, action, rightPlayer }) => {
      const prevCoins = Object.fromEntries(
        playersRef.current.map((p) => [p.id, p.coins]),
      )
      const updated = playersRef.current.map((p) => ({
        ...p,
        items: [...p.items],
        tokens: [...p.tokens],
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
            if (overflowCoins > 0) right.coins += overflowCoins
            itemUse()
            summary = `${left.name} gave ${transferred} item(s)${overflowCoins > 0 ? ` + ${overflowCoins} overflow coins` : ''} to ${right.name}!`
          }
        } else if (action.id === 'swapPositions') {
          const findFurthestOuter = (p) => {
            let bestIdx = -1
            let bestProg = -1
            p.tokens.forEach((prog, idx) => {
              if (prog >= 0 && prog < HOME_COLUMN_START && prog > bestProg) {
                bestProg = prog
                bestIdx = idx
              }
            })
            return bestIdx
          }
          const lIdx = findFurthestOuter(left)
          const rIdx = findFurthestOuter(right)
          if (lIdx !== -1 && rIdx !== -1) {
            const lTrack = getTrackIndexForProgress(left.seat, left.tokens[lIdx])
            const rTrack = getTrackIndexForProgress(right.seat, right.tokens[rIdx])
            const lStart = SEAT_CONFIG[left.seat].startIndex
            const rStart = SEAT_CONFIG[right.seat].startIndex
            const newLProg = Math.min(
              HOME_COLUMN_START - 1,
              (rTrack - lStart + TRACK_LENGTH) % TRACK_LENGTH,
            )
            const newRProg = Math.min(
              HOME_COLUMN_START - 1,
              (lTrack - rStart + TRACK_LENGTH) % TRACK_LENGTH,
            )
            left.tokens[lIdx] = newLProg
            right.tokens[rIdx] = newRProg
            itemUse()
            summary = `${left.name} & ${right.name} swapped their furthest outer-track tokens!`
          } else {
            const amt = Math.min(10, left.coins)
            left.coins -= amt
            right.coins += amt
            summary = `No tokens to swap — ${left.name} gave ${amt} coins to ${right.name}!`
          }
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
      finishTurnOrBonus(updated, bonusRollPendingRef.current)
    },
    [spawnCoinPopup, pushLog, finishTurnOrBonus],
  )

  const prepareSpecialModal = useCallback(
    (spaceType, actor, allPlayers, movedTokenIdx) => {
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
            summary = `${actor.name} and ${target.name} swap coin stashes & bonus +3 coins!`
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
        summary = 'Spinning gold coins rain across the outer track!'
      } else if (outcome.effect.kind === 'loseItem') {
        if (actor.items.length > 0) {
          const lostId = actor.items[Math.floor(Math.random() * actor.items.length)]
          summary = `${actor.name} lost ${SHOP_ITEMS[lostId]?.name || 'an item'}.`
        } else {
          summary = `Empty bag — ${actor.name} loses ${Math.abs(outcome.effect.fallbackCoins)} coins.`
        }
      } else if (outcome.effect.kind === 'move') {
        summary = `${actor.name}'s Token #${movedTokenIdx + 1} shifts ${outcome.effect.delta > 0 ? '+' : ''}${outcome.effect.delta} spaces!`
      } else if (outcome.effect.kind === 'allCoins') {
        summary = `Every player gains +${outcome.effect.amount} coins.`
      } else if (outcome.effect.kind === 'toggleFlipBoard') {
        summary = `Party Windfall! ${actor.name} gains +5 coins!`
      } else if (outcome.effect.kind === 'bowserRevolution') {
        const total = allPlayers.reduce((sum, p) => sum + p.coins, 0)
        const split = Math.floor(total / allPlayers.length)
        summary = `Coins pooled — everyone now has ${split} coins.`
      } else if (outcome.effect.kind === 'giveToLastPlace') {
        const others = allPlayers.filter((p) => p.id !== actor.id)
        const last = [...others].sort(
          (a, b) => getTotalProgressScore(a) - getTotalProgressScore(b),
        )[0]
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
        movedTokenIdx,
        player: actor,
      }
    },
    [],
  )

  const applyModalOutcome = useCallback(() => {
    if (!pendingModal) return
    const { outcome, targetPlayerId, movedTokenIdx, player, summary } =
      pendingModal
    const effect = outcome.effect

    const prevCoinsById = Object.fromEntries(
      playersRef.current.map((p) => [p.id, p.coins]),
    )

    let updatedPlayers = playersRef.current.map((p) => ({
      ...p,
      items: [...p.items],
      tokens: [...p.tokens],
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
      } else if (effect.kind === 'move' && movedTokenIdx !== undefined) {
        const curr = actor.tokens[movedTokenIdx]
        if (curr >= 0 && curr < FINISH_PROGRESS) {
          actor.tokens[movedTokenIdx] = Math.max(
            0,
            Math.min(HOME_COLUMN_START - 1, curr + effect.delta),
          )
          stepHop(2)
        }
      } else if (effect.kind === 'allCoins') {
        updatedPlayers = updatedPlayers.map((p) => ({
          ...p,
          coins: Math.max(0, p.coins + effect.amount),
        }))
      } else if (effect.kind === 'toggleFlipBoard') {
        actor.coins += 5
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
      } else if (
        (effect.kind === 'chanceSwapAllCoins' ||
          effect.kind === 'chanceSwapPositions') &&
        targetPlayerId
      ) {
        const target = updatedPlayers.find((p) => p.id === targetPlayerId)
        if (target) {
          const temp = actor.coins
          actor.coins = target.coins
          target.coins = temp
          if (effect.kind === 'chanceSwapPositions') {
            actor.coins += 3
          }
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
    finishTurnOrBonus(updatedPlayers, bonusRollPendingRef.current)
  }, [
    pendingModal,
    spawnCoinPopup,
    awardRandomItemOrCoins,
    spawnCoinShower,
    pushLog,
    finishTurnOrBonus,
  ])

  const executeRoll = useCallback(
    async ({ forcedDiceMode = null, exactRoll = null, sourceItem = null } = {}) => {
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
      const rolledSix = finalDice.includes(6) || totalRoll === 6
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

      if (sourceItem === 'luckySix') {
        showItemBanner({
          itemId: 'luckySix',
          player: actor,
          headline: `${actor.name} used Lucky Six!`,
          sub: 'Guaranteed 6 rolled!',
        })
        pushLog(`${actor.name} rolled a Lucky 6!`)
      } else if (exactRoll) {
        showItemBanner({
          itemId: 'customDice',
          player: actor,
          headline: `${actor.name} used Custom Dice!`,
          sub: `Exact roll: ${exactRoll}`,
        })
        pushLog(`${actor.name} used Custom Dice for ${exactRoll}.`)
      } else {
        pushLog(
          `${actor.name} rolled ${totalRoll}${finalDice.length > 1 ? ` (${finalDice.join(' + ')})` : ''}.`,
        )
      }

      const latestActor = playersRef.current[turnIdx]
      const legalMoves = getLegalLudoMoves(latestActor, totalRoll, rolledSix)

      if (legalMoves.length === 0) {
        pushLog(`${actor.name} has no legal move on ${totalRoll}.`)
        await sleep(550)
        if (gameRunIdRef.current !== runId) return
        finishTurnOrBonus(playersRef.current, false)
        return
      }

      let chosenMove = legalMoves[0]
      if (legalMoves.length > 1) {
        if (actor.type === 'cpu') {
          await sleep(280)
          if (gameRunIdRef.current !== runId) return
          chosenMove = chooseLudoCpuMove(
            latestActor,
            legalMoves,
            playersRef.current,
            actor.difficulty,
            {
              getTrackIndexForProgress,
              safeTrackIndices: SAFE_TRACK_INDICES,
              finishProgress: FINISH_PROGRESS,
              homeColumnStart: HOME_COLUMN_START,
            },
          )
        } else {
          pushLog(`${actor.name}: pick a highlighted token to move.`)
          chosenMove = await requestTokenChoice(legalMoves)
          if (gameRunIdRef.current !== runId) return
        }
      }

      // Animate token step-by-step
      setPhase('moving')
      setFocusTokenIdx(chosenMove.tokenIdx)

      let prog = chosenMove.from
      if (chosenMove.isExit) {
        prog = 0
        const actorNow = playersRef.current[turnIdx]
        let secondExitIdx = -1
        if (actorNow?.doubleExit) {
          secondExitIdx = actorNow.tokens.findIndex(
            (t, idx) => t === -1 && idx !== chosenMove.tokenIdx,
          )
        }
        const exited = playersRef.current.map((p, idx) => {
          if (idx !== turnIdx) return p
          const nextTokens = [...p.tokens]
          nextTokens[chosenMove.tokenIdx] = 0
          if (secondExitIdx !== -1) {
            nextTokens[secondExitIdx] = 0
          }
          return {
            ...p,
            tokens: nextTokens,
            doubleExit: secondExitIdx !== -1 ? false : p.doubleExit,
          }
        })
        setPlayers(exited)
        playersRef.current = exited
        stepHop(0)
        if (secondExitIdx !== -1) {
          showItemBanner({
            itemId: 'doubleExit',
            player: actor,
            headline: `${actor.name}'s Double Exit!`,
            sub: `Tokens #${chosenMove.tokenIdx + 1} & #${secondExitIdx + 1} launched!`,
          })
          pushLog(
            `${actor.name} launched 2 tokens (#${chosenMove.tokenIdx + 1} & #${secondExitIdx + 1}) with Double Exit!`,
          )
        } else {
          pushLog(
            `${actor.name} launched Token #${chosenMove.tokenIdx + 1} onto Start!`,
          )
        }
        await sleep(360)
      } else {
        let stepCount = 0
        while (prog < chosenMove.to) {
          if (gameRunIdRef.current !== runId) return
          prog += 1
          stepCount += 1
          const nextProg = prog
          const stepped = playersRef.current.map((p, idx) => {
            if (idx !== turnIdx) return p
            const nextTokens = [...p.tokens]
            nextTokens[chosenMove.tokenIdx] = nextProg
            return { ...p, tokens: nextTokens }
          })
          setPlayers(stepped)
          playersRef.current = stepped
          stepHop(stepCount - 1)

          // Pick up any physical 3D Coin Shower coin on this outer-track tile
          const stepTrack = getTrackIndexForProgress(actor.seat, nextProg)
          if (stepTrack !== null) {
            const hitCoin = boardCoinsRef.current.find(
              (c) => c.tileId === stepTrack,
            )
            if (hitCoin) {
              const remaining = boardCoinsRef.current.filter(
                (c) => c.tileId !== stepTrack,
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
                `${actor.name} picked up +${gain} coins${hasBoot ? ' (2× Boot!)' : ''}!`,
              )
            }
          }

          await sleep(210)

          if (gameRunIdRef.current !== runId) return

          // Open ShopModal when passing or landing on outer-track Shop tiles
          if (stepTrack !== null && LUDO_SHOP_INDICES.includes(stepTrack)) {
            await openShopForPlayer(playersRef.current[turnIdx], stepTrack + 1)
            if (gameRunIdRef.current !== runId) return
            setPhase('moving')
          }
        }
      }

      if (gameRunIdRef.current !== runId) return

      // Check token reaching exact center Finish
      if (prog === FINISH_PROGRESS) {
        ladderClimb()
        triggerFx(null, 0x3ecf8e, 0.3, 20)
        pushLog(`${actor.name}'s Token #${chosenMove.tokenIdx + 1} reached HOME!`)
        await sleep(360)
        if (gameRunIdRef.current !== runId) return
        if (getFinishedCount(playersRef.current[turnIdx]) >= TOKENS_PER_PLAYER) {
          pushLog(`${actor.name} brought all 4 tokens home and won!`)
          setWinnerId(actor.id)
          setPhase('finished')
          return
        }
      }

      // Check Capture on non-safe outer track tiles (respecting Safe Shield!)
      let captured = false
      const landedTrack = getTrackIndexForProgress(actor.seat, prog)
      if (landedTrack !== null && !SAFE_TRACK_INDICES.has(landedTrack)) {
        const victims = []
        const shielded = []
        const afterCapture = playersRef.current.map((p) => {
          if (p.id === actor.id) return p
          let hit = false
          const nextTokens = p.tokens.map((tProg) => {
            if (
              tProg >= 0 &&
              tProg < HOME_COLUMN_START &&
              getTrackIndexForProgress(p.seat, tProg) === landedTrack
            ) {
              if (p.safeShieldRounds > 0) {
                shielded.push(p.name)
                return tProg
              }
              hit = true
              return -1
            }
            return tProg
          })
          if (hit) victims.push(p.name)
          return hit ? { ...p, tokens: nextTokens } : p
        })

        if (shielded.length > 0 && victims.length === 0) {
          itemUse()
          pushLog(`${shielded[0]}'s Safe Shield blocked the capture!`)
          await sleep(340)
        }

        if (victims.length > 0) {
          captured = true
          const hasBoot = Boolean(afterCapture[turnIdx]?.goldenBoot)
          const captureCoins = hasBoot ? 10 : 5
          const rewarded = afterCapture.map((p, idx) =>
            idx === turnIdx
              ? { ...p, coins: p.coins + captureCoins, goldenBoot: false }
              : p,
          )
          setPlayers(rewarded)
          playersRef.current = rewarded
          snakeSlide()
          triggerFx(landedTrack, 0xf26457, 0.85, 22)
          spawnCoinPopup(actor.id, captureCoins, true)
          pushLog(
            `${actor.name} captured ${victims.join(' & ')} (+${captureCoins} coins${hasBoot ? ' · 2× Boot!' : ''} + bonus roll)!`,
          )
          await sleep(460)
        }
      }

      if (gameRunIdRef.current !== runId) return

      // Compute bonus roll eligibility (rolling 6 up to 2 consecutive times OR capturing)
      let grantBonus = false
      if (captured) {
        grantBonus = true
      } else if (rolledSix && consecutiveSixesRef.current < 2) {
        consecutiveSixesRef.current += 1
        grantBonus = true
        pushLog(`${actor.name} rolled a 6 — bonus roll!`)
      }
      bonusRollPendingRef.current = grantBonus

      // Resolve landed outer-track special space
      if (landedTrack !== null) {
        const tileType = getTrackTileType(landedTrack)
        const currentList = playersRef.current
        const landedActor = currentList[turnIdx]

        if (tileType === 'blue') {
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
            `${actor.name} landed on Blue (+${bonus} coins${hasBoot ? ' · 2× Boot!' : ''}).`,
          )
          await sleep(280)
          if (gameRunIdRef.current !== runId) return
          finishTurnOrBonus(updated, grantBonus)
          return
        }

        if (tileType === 'red') {
          const updated = currentList.map((p, idx) =>
            idx === turnIdx
              ? { ...p, coins: Math.max(0, p.coins + SPACE_COINS.red) }
              : p,
          )
          setPlayers(updated)
          playersRef.current = updated
          spawnCoinPopup(actor.id, SPACE_COINS.red, true)
          pushLog(`${actor.name} landed on Red (${SPACE_COINS.red} coins).`)
          await sleep(280)
          if (gameRunIdRef.current !== runId) return
          finishTurnOrBonus(updated, grantBonus)
          return
        }

        if (tileType === 'item') {
          const sorted = [...currentList].sort(
            (a, b) => getTotalProgressScore(b) - getTotalProgressScore(a),
          )
          const rank = sorted.findIndex((p) => p.id === landedActor.id) + 1
          const isTrailing = rank >= Math.max(3, Math.ceil(currentList.length / 2) + 1)
          setItemMinigameSession({ player: landedActor, isTrailing })
          setPhase('modal')
          return
        }

        if (tileType === 'lucky' || tileType === 'unlucky') {
          setRouletteSession({
            spaceType: tileType,
            player: landedActor,
            movedTokenIdx: chosenMove.tokenIdx,
          })
          setPhase('modal')
          return
        }

        if (tileType === 'chanceTime') {
          setChanceTimeActor(landedActor)
          setPhase('modal')
          return
        }

        if (tileType === 'event' || tileType === 'bowser') {
          if (tileType === 'bowser') {
            triggerFx(landedTrack, 0xef4444, 0.8, 20)
          }
          const modalPayload = prepareSpecialModal(
            tileType,
            landedActor,
            currentList,
            chosenMove.tokenIdx,
          )
          if (modalPayload) {
            setPendingModal(modalPayload)
            setPhase('modal')
            return
          }
        }
      }

      finishTurnOrBonus(playersRef.current, grantBonus)
    },
    [
      phase,
      activeDiceMode,
      openDiceOverlay,
      showItemBanner,
      pushLog,
      requestTokenChoice,
      openShopForPlayer,
      spawnCoinPopup,
      triggerFx,
      prepareSpecialModal,
      finishTurnOrBonus,
    ],
  )

  const handleUsePreRollItem = useCallback(
    (itemId) => {
      if (phase !== 'idle') return
      const turnIdx = currentTurnRef.current
      const actor = playersRef.current[turnIdx]
      if (!actor || !actor.items.includes(itemId)) return

      if (itemId === 'luckySix') {
        consumePlayerItem(turnIdx, 'luckySix')
        executeRoll({ exactRoll: 6, sourceItem: 'luckySix' })
        return
      }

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

      if (itemId === 'safeShield') {
        activateSafeShield(turnIdx)
        return
      }

      if (itemId === 'doubleExit') {
        activateDoubleExit(turnIdx)
        return
      }

      if (
        itemId === 'customDice' ||
        itemId === 'cursedDice' ||
        itemId === 'jinxToken' ||
        itemId === 'coinMagnet'
      ) {
        setItemPicker({ kind: itemId })
      }
    },
    [
      phase,
      activeDiceMode,
      consumePlayerItem,
      executeRoll,
      showItemBanner,
      pushLog,
      activateGoldenBoot,
      activateSafeShield,
      activateDoubleExit,
    ],
  )

  // Keyboard shortcuts: Space to roll, C to toggle camera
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
  }, [
    phase,
    itemPicker,
    diceSession,
    currentPlayer,
    executeRoll,
    handleToggleCamera,
  ])

  // Automatic CPU turns
  useEffect(() => {
    if (phase !== 'idle') return undefined
    const actor = players[currentTurn]
    if (!actor || actor.type !== 'cpu') return undefined

    const delay = getCpuTurnDelay(actor.difficulty)
    const timer = setTimeout(() => {
      const cpuItem = chooseLudoCpuItem(
        actor,
        playersRef.current,
        actor.difficulty,
      )

      if (!cpuItem) {
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'luckySix') {
        consumePlayerItem(currentTurnRef.current, 'luckySix')
        executeRoll({ exactRoll: 6, sourceItem: 'luckySix' })
        return
      }

      if (cpuItem.itemId === 'customDice' && cpuItem.customRoll) {
        consumePlayerItem(currentTurnRef.current, 'customDice')
        executeRoll({ exactRoll: cpuItem.customRoll, sourceItem: 'customDice' })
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

      if (cpuItem.itemId === 'jinxToken' && cpuItem.targetId) {
        applyJinxToken(currentTurnRef.current, cpuItem.targetId)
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

      if (cpuItem.itemId === 'safeShield') {
        activateSafeShield(currentTurnRef.current)
        executeRoll()
        return
      }

      if (cpuItem.itemId === 'doubleExit') {
        activateDoubleExit(currentTurnRef.current)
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
    applyJinxToken,
    applyCoinMagnet,
    activateGoldenBoot,
    activateSafeShield,
    activateDoubleExit,
  ])

  function handlePlayAgain() {
    gameRunIdRef.current += 1
    const fresh = createInitialLudoPlayers(playerConfigs)
    setPlayers(fresh)
    playersRef.current = fresh
    setCurrentTurn(0)
    setRound(1)
    setPhase('idle')
    setDiceDisplay([1])
    setRollSumPop(null)
    setActiveDiceMode('normal')
    setFocusTokenIdx(0)
    setPendingSelection(null)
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
    consecutiveSixesRef.current = 0
    bonusRollPendingRef.current = false
    setCoinPopups([])
    setItemBanner(null)
    setToast('New Ludo match — roll a 6 to launch!')
    setLogs(['Match restarted — bring all 4 tokens home to win!'])
  }

  function handleToggleMute() {
    const next = toggleMuted()
    setMutedState(next)
  }

  const standings = useMemo(() => {
    return [...players].sort((a, b) => {
      const fDiff = getFinishedCount(b) - getFinishedCount(a)
      if (fDiff !== 0) return fDiff
      const pDiff = getTotalProgressScore(b) - getTotalProgressScore(a)
      if (pDiff !== 0) return pDiff
      return b.coins - a.coins
    })
  }, [players])

  const winner = players.find((p) => p.id === winnerId)
  const opponents = players.filter((p) => p.id !== currentPlayer?.id)
  const selectableIndices = useMemo(
    () => (pendingSelection ? pendingSelection.moves.map((m) => m.tokenIdx) : []),
    [pendingSelection],
  )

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
            <TargetIcon size={16} />
            <span>Ludo Party</span>
            <span className="round-pill tabular">Round {round}</span>
          </div>
        </div>

        <div className="topbar-right">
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
        <section className="board-column" aria-label="3D Ludo board">
          <div className="toast-bar" role="status" aria-live="polite">
            {toast}
          </div>

          <div className="board-3d-frame">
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

            <LudoBoard3D
              players={players}
              activePlayerId={currentPlayer?.id}
              focusTokenIdx={focusTokenIdx}
              selectableTokenIndices={selectableIndices}
              cameraMode={cameraMode}
              onSelectToken={handleSelectToken}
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
            <span className="legend-item legend--ladder">★ Safe</span>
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
                    {phase === 'selecting'
                      ? 'Tap a highlighted token or pick below'
                      : activeDiceMode === 'doubleDice'
                        ? 'Double Dice armed (2–12)'
                        : activeDiceMode === 'tripleDice'
                          ? 'Triple Dice armed (3–18)'
                          : currentPlayer?.type === 'cpu'
                            ? `CPU (${currentPlayer.difficulty}) playing...`
                            : 'Tap Roll or press Space'}
                  </span>
                )}
              </div>
            </div>

            {/* Quick-pick token buttons when Human has 2+ legal moves */}
            {phase === 'selecting' && pendingSelection && (
              <div className="ludo-token-picker">
                <div className="preroll-items-header">
                  <span>Choose Token to Move</span>
                  <span className="muted-tag">or tap 3D pawn</span>
                </div>
                <div className="ludo-token-btns">
                  {pendingSelection.moves.map((move) => (
                    <button
                      key={move.tokenIdx}
                      type="button"
                      className="ludo-token-pick-btn"
                      onClick={() => handleSelectToken(move.tokenIdx)}
                    >
                      <strong>Token {move.tokenIdx + 1}</strong>
                      <span className="tabular">
                        {move.isExit
                          ? 'Leave Yard'
                          : move.to === FINISH_PROGRESS
                            ? 'Reach HOME!'
                            : `${move.from} → ${move.to}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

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
                    const canTap =
                      currentPlayer.type === 'human' &&
                      phase === 'idle' &&
                      (activeDiceMode === 'normal' ||
                        itemId === 'cursedDice' ||
                        itemId === 'jinxToken' ||
                        itemId === 'coinMagnet' ||
                        itemId === 'goldenBoot' ||
                        itemId === 'safeShield' ||
                        itemId === 'doubleExit')

                    return (
                      <button
                        key={`${itemId}-${idx}`}
                        type="button"
                        className="item-chip"
                        disabled={!canTap}
                        onClick={() => handleUsePreRollItem(itemId)}
                        title={item?.description}
                      >
                        <ItemIcon itemId={itemId} size={13} />
                        <span>{item?.name || itemId}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="preroll-empty">
                  Empty — pass a Shop tile to buy Lucky Six or Jinx Token.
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
                    : phase === 'selecting'
                      ? 'Pick a Token...'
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
                const finished = getFinishedCount(p)
                const activeOnBoard = p.tokens.filter(
                  (t) => t >= 0 && t < FINISH_PROGRESS,
                ).length
                const cardPopups = coinPopups.filter((pop) => pop.playerId === p.id)

                const groupedItems = []
                for (const id of p.items) {
                  const existing = groupedItems.find((e) => e.id === id)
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
                            {p.safeShieldRounds > 0 && (
                              <span
                                className="shield-pill"
                                title="Safe Shield active (protected from capture)"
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
                            {p.doubleExit && (
                              <span
                                className="boost-pill"
                                title="Double Exit armed (2 tokens exit on 6)"
                              >
                                <DoubleExitIcon size={11} /> 2×6
                              </span>
                            )}
                          </div>
                          <div className="hud-player-meta tabular">
                            Home {finished}/{TOKENS_PER_PLAYER} · Out {activeOnBoard}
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
                      <div
                        className="hud-item-strip"
                        aria-label={`${p.name} items`}
                      >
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
                  <EventIcon size={14} />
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
                        executeRoll({ exactRoll: num, sourceItem: 'customDice' })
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
                      : 'Choose an opponent to knock their furthest active token back 3 spaces:'}
                </p>
                <div className="target-list">
                  {opponents.map((opp) => {
                    const outCount = opp.tokens.filter(
                      (t) => t >= 0 && t < HOME_COLUMN_START,
                    ).length
                    return (
                      <button
                        key={opp.id}
                        type="button"
                        className="target-row-btn"
                        disabled={
                          itemPicker.kind === 'jinxToken' && outCount === 0
                        }
                        onClick={() => {
                          const kind = itemPicker.kind
                          setItemPicker(null)
                          if (kind === 'cursedDice') {
                            applyCursedDice(currentTurnRef.current, opp.id)
                          } else if (kind === 'coinMagnet') {
                            applyCoinMagnet(currentTurnRef.current, opp.id)
                          } else {
                            applyJinxToken(currentTurnRef.current, opp.id)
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
                          {itemPicker.kind === 'jinxToken'
                            ? `${outCount} on track`
                            : itemPicker.kind === 'coinMagnet'
                              ? `${opp.coins} coins`
                              : `Home ${getFinishedCount(opp)}/4`}
                        </span>
                      </button>
                    )
                  })}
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
          mode="ludo"
          player={shopSession.player}
          allPlayers={players}
          items={ludoShopItems}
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
          mode="ludo"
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
            <h2 className="winner-title">{winner.name} Wins Ludo!</h2>
            <p className="winner-subtitle tabular">
              All 4 tokens home in Round {round} with {winner.coins} coins.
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
                  <span className="standing-pos tabular">
                    Home {getFinishedCount(p)}/4
                  </span>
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
