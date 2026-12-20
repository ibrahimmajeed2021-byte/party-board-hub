import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MAX_ITEMS_PER_PLAYER } from '../config/economy'
import {
  chooseCpuShopPurchase,
  chooseLudoCpuShopPurchase,
  getCpuModalDelay,
} from '../engine/cpuAI'
import { shopBuy } from '../engine/sound'
import { CoinIcon, ItemIcon, ShopIcon } from './Icons'

const ITEM_EFFECT_TAGS = {
  doubleDice: 'Roll 2 dice (2–12)',
  tripleDice: 'Roll 3 dice (3–18)',
  cursedDice: 'Opponent rolls 1–3',
  customDice: 'Pick exact 1–6',
  snakeShield: 'Passive: blocks 1 snake',
  swapPipe: 'Swap tiles w/ rival',
  luckySix: 'Guaranteed 6 next roll',
  jinxToken: 'Knock rival token -3',
  coinMagnet: 'Steal up to 5 coins',
  goldenBoot: '2× next coin bonus',
  ladderBoost: '+4 tiles after ladder',
  boardFlipper: 'Flip snakes & ladders',
  safeShield: 'No captures for 1 round',
  doubleExit: '2 tokens exit on 6',
  warpBox: 'Warp to random space',
  goldenPipe: 'Warp right to the Star!',
  turboShroom: '+5 bonus spaces next roll',
  starWhistle: 'Move Star to new spot',
  swapMirror: 'Swap spots with a rival',
  plunderChest: 'Steal 1 random rival item',
  duelGlove: 'Start instant Coin Duel',
}

export default function ShopModal({
  mode = 'snakes',
  player,
  allPlayers,
  items,
  tileNumber,
  isHomestretch = false,
  ruleset = 'party',
  shopStock = null,
  discountRate = 0,
  onBuy,
  onSkip,
}) {
  const [cpuChoice, setCpuChoice] = useState(null)
  const [purchasingId, setPurchasingId] = useState(null)
  const committedRef = useRef(false)

  const visibleItems = useMemo(
    () =>
      (items || [])
        .filter((item) => !item.homestretchOnly || isHomestretch)
        .map((item) => ({
          ...item,
          effectivePrice:
            discountRate > 0
              ? Math.max(1, Math.floor(item.price * (1 - discountRate)))
              : item.price,
          remainingStock:
            ruleset === 'pro' && shopStock ? (shopStock[item.id] ?? 0) : null,
        })),
    [items, isHomestretch, discountRate, ruleset, shopStock],
  )

  const ownedCounts = useMemo(() => {
    const counts = {}
    for (const id of player?.items || []) {
      counts[id] = (counts[id] || 0) + 1
    }
    return counts
  }, [player])

  const triggerPurchase = useCallback(
    (item) => {
      if (committedRef.current) return
      committedRef.current = true
      setPurchasingId(item.id)
      shopBuy()
      setTimeout(() => {
        onBuy(item)
      }, 310)
    },
    [onBuy],
  )

  const bagCount = player?.items?.length || 0
  const isBagFull = bagCount >= MAX_ITEMS_PER_PLAYER

  useEffect(() => {
    if (!player || player.type !== 'cpu') return undefined

    const buyableForCpu = visibleItems
      .filter((i) => i.remainingStock === null || i.remainingStock > 0)
      .map((i) => ({ ...i, price: i.effectivePrice }))

    const chosenRaw = isBagFull
      ? null
      : mode === 'ludo'
        ? chooseLudoCpuShopPurchase(player, allPlayers, buyableForCpu, player.difficulty)
        : chooseCpuShopPurchase(player, allPlayers, buyableForCpu, player.difficulty)
    const chosen = chosenRaw
      ? visibleItems.find((i) => i.id === chosenRaw.id) || chosenRaw
      : null

    const previewTimer = setTimeout(() => {
      setCpuChoice(chosen ? { type: 'buy', item: chosen } : { type: 'skip' })
    }, 460)

    const finishTimer = setTimeout(() => {
      if (chosen) {
        triggerPurchase(chosen)
      } else if (!committedRef.current) {
        committedRef.current = true
        onSkip()
      }
    }, Math.max(950, getCpuModalDelay(player.difficulty) - 180))

    return () => {
      clearTimeout(previewTimer)
      clearTimeout(finishTimer)
    }
  }, [mode, isBagFull, player, allPlayers, visibleItems, triggerPurchase, onSkip])

  if (!player) return null

  const isCpu = player.type === 'cpu'
  const purchasingItem = visibleItems.find((i) => i.id === purchasingId)
  const displayCoins = purchasingItem
    ? Math.max(0, player.coins - purchasingItem.effectivePrice)
    : player.coins

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Item Shop"
    >
      <div className="modal-card modal-card--shop modal-card--shop-3d modal-card--animate">
        <div className="shop-counter-strip">
          <div className="shop-counter-left">
            <span className="modal-badge modal-badge--shop">
              <ShopIcon size={14} />
              <span>Item Counter · Tile {tileNumber}</span>
            </span>
            {discountRate > 0 && (
              <span className="shop-discount-pill">
                PENNY ALLY · {Math.round(discountRate * 100)}% OFF!
              </span>
            )}
            <span className="shop-merchant-line">
              {isBagFull
                ? `Bag Full (${bagCount}/${MAX_ITEMS_PER_PLAYER}) — use an item first`
                : isCpu
                  ? cpuChoice?.type === 'buy'
                    ? `${player.name} picked ${cpuChoice.item.name}`
                    : cpuChoice?.type === 'skip'
                      ? `${player.name} is saving coins`
                      : `${player.name} is browsing...`
                  : `Pick one item (${bagCount}/${MAX_ITEMS_PER_PLAYER} in bag)`}
            </span>
          </div>

          <div className="shop-purse">
            <span className="shop-purse-label">
              <span
                className="player-dot"
                style={{ backgroundColor: player.color }}
              />
              <span>{player.name}</span>
            </span>
            <span
              className={`shop-purse-value tabular ${purchasingItem ? 'is-spending' : ''}`}
            >
              <CoinIcon size={16} />
              <span>{displayCoins}</span>
            </span>
          </div>
        </div>

        <div className="shop-grid">
          {visibleItems.map((item) => {
            const outOfStock =
              item.remainingStock !== null && item.remainingStock <= 0
            const affordable =
              !isBagFull && !outOfStock && player.coins >= item.effectivePrice
            const owned = ownedCounts[item.id] || 0
            const isHighlighted = cpuChoice?.item?.id === item.id
            const isFlashing = purchasingId === item.id

            return (
              <button
                key={item.id}
                type="button"
                className={[
                  'shop-item-card',
                  affordable ? 'is-affordable' : 'is-unaffordable',
                  isHighlighted ? 'is-selected' : '',
                  isFlashing ? 'is-purchasing' : '',
                  item.homestretchOnly ? 'shop-item-card--homestretch' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={isCpu || !affordable || Boolean(purchasingId)}
                onClick={() => triggerPurchase(item)}
              >
                <div className="shop-item-top">
                  <span className="shop-item-pedestal">
                    <ItemIcon itemId={item.id} size={18} />
                  </span>
                  <div className="shop-item-badges">
                    {item.homestretchOnly && (
                      <span className="shop-homestretch-badge">LAST 5 TURNS</span>
                    )}
                    {item.remainingStock !== null && (
                      <span
                        className={`shop-stock-badge tabular ${outOfStock ? 'is-out' : ''}`}
                      >
                        {outOfStock ? 'OUT' : `${item.remainingStock} left`}
                      </span>
                    )}
                    {owned > 0 && (
                      <span className="shop-owned-badge tabular">
                        ×{owned}
                      </span>
                    )}
                    <span className="shop-item-price">
                      <CoinIcon size={13} />
                      <span className="tabular">{item.effectivePrice}</span>
                    </span>
                  </div>
                </div>
                <div className="shop-item-name">{item.name}</div>
                <div className="shop-item-tag">
                  {ITEM_EFFECT_TAGS[item.id] || item.description}
                </div>
              </button>
            )
          })}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-secondary btn-full"
            disabled={Boolean(purchasingId)}
            onClick={() => {
              if (committedRef.current) return
              committedRef.current = true
              onSkip()
            }}
          >
            {isCpu ? 'Skip wait' : 'Skip Shop'}
          </button>
        </div>
      </div>
    </div>
  )
}
