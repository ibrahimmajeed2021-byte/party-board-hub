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
      'Wait for green, then slam the 3D arcade pad or hit Space first. False starts disqualify!',
    component: ReactionFlash,
  },
  {
    id: 'chargeRace',
    name: 'Charge Race',
    shortName: 'Charge',
    category: 'ffa',
    pack: 'action',
    tagline:
      '8-second sprint! Tap or mash Space to race your marker down the 3D track.',
    component: ChargeRace,
  },
  {
    id: 'memoryGrid',
    name: 'Memory Grid',
    shortName: 'Memory',
    category: 'ffa',
    pack: 'family',
    tagline:
      'Watch the tile flip pattern on the 3×3 bevelled board, then repeat it cleanly.',
    component: MemoryGrid,
  },
  {
    id: 'targetPop',
    name: 'Target Pop',
    shortName: 'Targets',
    category: 'ffa',
    pack: 'action',
    tagline:
      '10-second 3×3 reflex board! Tap raised green targets (+1) and dodge red bombs (-1).',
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
      '10-second 3D 4-lane catcher! Move your catcher bar (tap or 1–4) for gold coins and dodge bombs.',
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
      '5-round Stroop challenge! Tap the INK colour (or 1–4) and ignore the printed word.',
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
      '10s 3×3 survival! Solo sweeps the crimson spotlight to tag all 3 runners; Trio dodges until 0s.',
    component: SpotlightDodge,
  },
  {
    id: 'coinHeist',
    name: 'Coin Heist',
    shortName: 'Heist',
    category: '1v3',
    pack: 'pro',
    tagline:
      '10s 4-lane vault scramble! Solo snatches gold chests while the Trio slams lane shields to block.',
    component: CoinHeist,
  },
]

export function getMinigamePool({
  mode = 'party',
  category = 'ffa',
  pack = 'all',
  excludeId = null,
} = {}) {
  let pool = [...MINIGAMES]

  if (mode === 'party' && pack && pack !== 'all') {
    const byPack = pool.filter((m) => m.pack === pack)
    if (byPack.length > 0) pool = byPack
  }

  if (mode === 'party' && category && category !== 'ffa') {
    const byCategory = pool.filter((m) => m.category === category)
    if (byCategory.length > 0) {
      pool = byCategory
    }
    // Graceful fallback to FFA pool if team-specific minigame pool is empty
  } else {
    const ffaPool = pool.filter((m) => m.category === 'ffa')
    if (ffaPool.length > 0) pool = ffaPool
  }

  if (excludeId && pool.length > 1) {
    const filtered = pool.filter((m) => m.id !== excludeId)
    if (filtered.length > 0) pool = filtered
  }

  return pool
}
