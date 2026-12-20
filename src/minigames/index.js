import ChargeRace from './ChargeRace'
import CoinRain from './CoinRain'
import MemoryGrid from './MemoryGrid'
import QuickMath from './QuickMath'
import ReactionFlash from './ReactionFlash'
import StopTheBar from './StopTheBar'
import TargetPop from './TargetPop'

export const MINIGAMES = [
  {
    id: 'reactionFlash',
    name: 'Reaction Flash',
    tagline:
      'Wait for green, then tap or hit Space first. False starts disqualify!',
    component: ReactionFlash,
  },
  {
    id: 'chargeRace',
    name: 'Charge Race',
    tagline:
      '8-second sprint! Tap or mash Space to fill your bar before the clock hits zero.',
    component: ChargeRace,
  },
  {
    id: 'memoryGrid',
    name: 'Memory Grid',
    tagline:
      'Watch the 4-tile pattern flash on the 3×3 board, then repeat it cleanly.',
    component: MemoryGrid,
  },
  {
    id: 'targetPop',
    name: 'Target Pop',
    tagline:
      '10-second 3×3 reflex grid! Tap green targets (+1) and dodge red bombs (-1).',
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
      '3 timing tries! Tap or press Space to stop the marker inside the green sweet spot.',
    component: StopTheBar,
  },
  {
    id: 'coinRain',
    name: 'Coin Rain',
    tagline:
      '10-second 4-lane catcher! Tap lanes (or 1–4) to catch falling coins and dodge bombs.',
    component: CoinRain,
  },
]
