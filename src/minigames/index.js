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
    tagline:
      'Wait for green, then slam the 3D arcade pad or hit Space first. False starts disqualify!',
    component: ReactionFlash,
  },
  {
    id: 'chargeRace',
    name: 'Charge Race',
    tagline:
      '8-second sprint! Tap or mash Space to race your marker down the 3D track.',
    component: ChargeRace,
  },
  {
    id: 'memoryGrid',
    name: 'Memory Grid',
    tagline:
      'Watch the 4-tile flip pattern on the 3×3 bevelled board, then repeat it cleanly.',
    component: MemoryGrid,
  },
  {
    id: 'targetPop',
    name: 'Target Pop',
    tagline:
      '10-second 3×3 reflex board! Tap raised green targets (+1) and dodge red bombs (-1).',
    component: TargetPop,
  },
  {
    id: 'quickMath',
    name: 'Quick Math',
    tagline:
      '5 rapid-fire arithmetic questions! Accuracy and speed decide the podium.',
    component: QuickMath,
  },
  {
    id: 'stopTheBar',
    name: 'Stop The Bar',
    tagline:
      '3 timing tries! Tap or press Space to stop the marker inside the glowing green sweet spot.',
    component: StopTheBar,
  },
  {
    id: 'coinRain',
    name: 'Coin Rain',
    tagline:
      '10-second 3D 4-lane catcher! Move your catcher bar (tap or 1–4) for gold coins and dodge bombs.',
    component: CoinRain,
  },
  {
    id: 'pictureRotate',
    name: 'Picture Rotate',
    tagline:
      'Unscramble the 3×3 emblem! Tap tiles (or press 1–9) to rotate 90° clockwise until aligned.',
    component: PictureRotate,
  },
]
