import { stageArtUrl } from '../art'
import ChargeRace from './ChargeRace'
import CoinHeist from './CoinHeist'
import CoinRain from './CoinRain'
import ColorMatch from './ColorMatch'
import CosmicHoop from './CosmicHoop'
import { RingRush, SnapShore } from './IslandGames'
import MemoryGrid from './MemoryGrid'
import PictureRotate from './PictureRotate'
import QuickMath from './QuickMath'
import ReactionFlash from './ReactionFlash'
import RelayCharge from './RelayCharge'
import RotatePuzzle from './RotatePuzzle'
import SafeVault from './SafeVault'
import SpotlightDodge from './SpotlightDodge'
import StopTheBar from './StopTheBar'
import SyncMatch from './SyncMatch'
import TargetPop from './TargetPop'

export const MINIGAMES = [
  {
    id: 'reactionFlash',
    name: 'Reaction Flash',
    shortName: 'Reaction',
    category: 'ffa',
    pack: 'action',
    tagline:
      'Tap the pad to arm it. Wait for green, then tap or press Space. An early hit is a false start.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: ReactionFlash,
  },
  {
    id: 'chargeRace',
    name: 'Charge Race',
    shortName: 'Charge',
    category: 'ffa',
    pack: 'action',
    tagline:
      'Tap or press Space as fast as you can for eight seconds.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: ChargeRace,
  },
  {
    id: 'memoryGrid',
    name: 'Memory Grid',
    shortName: 'Memory',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Watch the tiles light up. Repeat the pattern in the order shown on the next screen.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'reverse', label: 'Reverse' },
    ],
    component: MemoryGrid,
  },
  {
    id: 'targetPop',
    name: 'Target Pop',
    shortName: 'Targets',
    category: 'ffa',
    pack: 'action',
    tagline:
      'Tap green targets for a point. Hitting a red bomb costs a point. You have ten seconds.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: TargetPop,
  },
  {
    id: 'quickMath',
    name: 'Quick Math',
    shortName: 'Math',
    category: 'ffa',
    pack: 'pro',
    tagline:
      '5 rapid-fire arithmetic questions! Accuracy and speed decide the podium.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'blitz', label: 'Blitz' },
    ],
    component: QuickMath,
  },
  {
    id: 'stopTheBar',
    name: 'Stop The Bar',
    shortName: 'Stop Bar',
    category: 'ffa',
    pack: 'pro',
    tagline:
      '3 timing tries! Tap or press Space to stop the marker inside the glowing green sweet spot.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: StopTheBar,
  },
  {
    id: 'coinRain',
    name: 'Coin Rain',
    shortName: 'Coin Rain',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Tap a lane or use keys 1–4. Catch gold coins and dodge bombs for ten seconds.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: CoinRain,
  },
  {
    id: 'pictureRotate',
    name: 'Picture Rotate',
    shortName: 'Pic Spin',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Unscramble the 3×3 emblem! Tap tiles (or press 1–9) to rotate 90° clockwise until aligned.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'reverse', label: 'Reverse' },
    ],
    component: PictureRotate,
  },
  {
    id: 'colorMatch',
    name: 'Color Match',
    shortName: 'Colors',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Choose the ink colour, even when the word says something else. Tap or use keys 1–4.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'blitz', label: 'Blitz' },
    ],
    component: ColorMatch,
  },
  {
    id: 'safeVault',
    name: 'Safe Vault',
    shortName: 'Vault',
    category: 'ffa',
    pack: 'pro',
    tagline:
      'Crack 3 spinning lock rings! Tap or press Space as each gold notch crosses the top marker.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'reverse', label: 'Reverse' },
    ],
    component: SafeVault,
  },
  {
    id: 'relayCharge',
    name: 'Relay Charge',
    shortName: 'Relay',
    category: '2v2',
    pack: 'action',
    tagline:
      '2v2 battery sprint! Partner 1 charges 0–50%, then hands off to Partner 2 for 50–100%.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: RelayCharge,
  },
  {
    id: 'syncMatch',
    name: 'Sync Match',
    shortName: 'Pairs',
    category: '2v2',
    pack: 'family',
    tagline:
      '2v2 shared memory board! Alternate flips with your partner to claim the most pairs.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'blitz', label: 'Blitz' },
    ],
    component: SyncMatch,
  },
  {
    id: 'spotlightDodge',
    name: 'Spotlight Dodge',
    shortName: 'Spotlight',
    category: '1v3',
    pack: 'action',
    tagline:
      'The solo player has ten seconds to catch three runners in the spotlight. Tap a square to move.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: SpotlightDodge,
  },
  {
    id: 'coinHeist',
    name: 'Coin Heist',
    shortName: 'Heist',
    category: '1v3',
    pack: 'pro',
    tagline:
      'The solo player taps lanes to grab chests. The other team shields the lanes for ten seconds.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: CoinHeist,
  },
  {
    id: 'ringRush',
    name: 'Ring Rush',
    shortName: 'Rings',
    category: 'ffa',
    pack: 'action',
    tagline:
      'Tap a lane or press 1–3 to fly through each gold ring. Catch three in a row for bonus points!',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
      { id: 'reverse', label: 'Reverse' },
    ],
    component: RingRush,
  },
  {
    id: 'snapShore',
    name: 'Snap Shore',
    shortName: 'Snap',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Tap the orange crab before it dives. Avoid the purple decoy! Use the number keys or tap a pool.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'turbo', label: 'Turbo' },
    ],
    component: SnapShore,
  },
  {
    id: 'rotate-puzzle',
    name: 'Rotate Puzzle',
    shortName: 'Spin Grid',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Tap tiles (or press 1–9) to spin every glowing arrow upright! Build alignment combos before time runs out.',
    variants: [
      { id: 'classic', label: 'Classic' },
      { id: 'mirror', label: 'Mirror' },
      { id: 'blitz', label: 'Blitz' },
    ],
    component: RotatePuzzle,
  },
  {
    id: 'cosmic-hoop',
    name: 'Cosmic Hoop',
    shortName: 'Hoops',
    category: 'ffa',
    pack: 'action',
    tagline:
      'Time your shot inside the green swish zone over a starfield court! Chain 3+ swishes for a streak bonus.',
    variants: [
      { id: 'standard', label: 'Standard' },
      { id: 'drift-rim', label: 'Drift Rim' },
      { id: 'combo-rush', label: 'Combo Rush' },
    ],
    component: CosmicHoop,
  },
].map((game) => ({ ...game, art: game.id }))

export function cover(game) {
  return stageArtUrl(game.id)
}

export function stage(game) {
  return stageArtUrl(game.id)
}

export function pickRandomVariant(game) {
  const list = game?.variants || []
  if (list.length === 0) return { id: 'classic', label: 'Classic' }
  return list[Math.floor(Math.random() * list.length)]
}

export function getMinigamePool({
  mode = 'party',
  category = 'ffa',
  pack = 'all',
  excludeId = null,
} = {}) {
  const format = mode === 'party' ? category : 'ffa'
  const compatible = MINIGAMES.filter((m) => m.category === format)
  const preferred = compatible.filter((m) => mode === 'party' && m.pack === pack)
  const pool = preferred.length ? preferred : compatible
  return pool.length > 1 ? pool.filter((m) => m.id !== excludeId) : pool
}
