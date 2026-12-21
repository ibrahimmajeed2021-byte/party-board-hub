import { artUrl } from '../art'
import { RingRush, SnapShore } from './IslandGames'
import ChargeRace from './ChargeRace'
import CoinHeist from './CoinHeist'
import CoinRain from './CoinRain'
import ColorMatch from './ColorMatch'
import MemoryGrid from './MemoryGrid'
import PictureRotate from './PictureRotate'
import QuickMath from './QuickMath'
import ReactionFlash from './ReactionFlash'
import RelayCharge from './RelayCharge'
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
    component: CoinRain,
  },
  {
    id: 'pictureRotate',
    name: 'Picture Rotate',
    shortName: 'Rotate',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Unscramble the 3×3 emblem! Tap tiles (or press 1–9) to rotate 90° clockwise until aligned.',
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
    component: CoinHeist,
  },
  {
    id: 'ringRush', name: 'Ring Rush', shortName: 'Rings', category: 'ffa', pack: 'action',
    tagline: 'Tap a lane or press 1–3 to fly through each gold ring. Catch three in a row for bonus points!',
    component: RingRush,
  },
  {
    id: 'snapShore', name: 'Snap Shore', shortName: 'Snap', category: 'ffa', pack: 'family',
    tagline: 'Tap the orange crab before it dives. Avoid the purple decoy! Use the number keys or tap a pool.',
    component: SnapShore,
  },
].map((game, index) => ({ ...game, art: index }))

export function cover(game) {
  return artUrl('arcade/' + game.art)
}

export function getMinigamePool({
  mode = 'party', category = 'ffa', pack = 'all', excludeId = null,
} = {}) {
  const format = mode === 'party' ? category : 'ffa'
  const compatible = MINIGAMES.filter(m => m.category === format)
  const preferred = compatible.filter(m => mode === 'party' && m.pack === pack)
  const pool = preferred.length ? preferred : compatible
  return pool.length > 1 ? pool.filter(m => m.id !== excludeId) : pool
}
