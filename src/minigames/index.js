import ChargeRace from './ChargeRace'
import CoinRain from './CoinRain'
import MemoryGrid from './MemoryGrid'
import PictureRotate from './PictureRotate'
import QuickMath from './QuickMath'
import ReactionFlash from './ReactionFlash'
import StopTheBar from './StopTheBar'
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
