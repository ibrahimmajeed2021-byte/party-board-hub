export const THEME_STORAGE_KEY = 'pbh_board_theme'

export const BOARD_THEMES = {
  obsidian: {
    id: 'obsidian',
    name: 'Sky Kingdom',
    tagline: 'Sunny clouds & ivory sky islands',
    swatch: ['#38BDF8', '#FACC15'],
    bgHex: '#5CC8FF',
    fogDensity: 0.0075,
    groundColor: 0x7dd3fc,
    plinthColor: 0xfffbeb,
    rimColor: 0xfef3c7,
    pillarColor: 0xfef9c3,
    lanternColor: 0xfacc15,
    hemiSky: 0xffffff,
    hemiGround: 0xbae6fd,
    keyColor: 0xfffbeb,
    keyIntensity: 1.55,
    rimLightColor: 0xfacc15,
    rimLightIntensity: 0.52,
    particleColor: 0xfacc15,
  },
  sunset: {
    id: 'sunset',
    name: 'Sunny Resort',
    tagline: 'Coral-peach sky & turquoise lagoon',
    swatch: ['#FB923C', '#14B8A6'],
    bgHex: '#FFB085',
    fogDensity: 0.0072,
    groundColor: 0x14b8a6,
    plinthColor: 0xfef3c7,
    rimColor: 0xfde68a,
    pillarColor: 0xfcd34d,
    lanternColor: 0x14b8a6,
    hemiSky: 0xfff7ed,
    hemiGround: 0x99f6e4,
    keyColor: 0xffe4b5,
    keyIntensity: 1.58,
    rimLightColor: 0x2dd4bf,
    rimLightIntensity: 0.58,
    particleColor: 0xfde047,
  },
  arcade: {
    id: 'arcade',
    name: 'Rainbow Arcade',
    tagline: 'Electric indigo, pastel neon & confetti',
    swatch: ['#6366F1', '#EC4899'],
    bgHex: '#4338CA',
    fogDensity: 0.0085,
    groundColor: 0x3730a3,
    plinthColor: 0x4f46e5,
    rimColor: 0x6366f1,
    pillarColor: 0x818cf8,
    lanternColor: 0x38bdf8,
    hemiSky: 0xf5d0fe,
    hemiGround: 0x4338ca,
    keyColor: 0xfef9c3,
    keyIntensity: 1.48,
    rimLightColor: 0xf472b6,
    rimLightIntensity: 0.65,
    particleColor: 0x67e8f9,
  },
}

export const BOARD_THEME_LIST = Object.values(BOARD_THEMES)

export function loadSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved && BOARD_THEMES[saved] ? saved : 'obsidian'
  } catch {
    return 'obsidian'
  }
}

export function saveTheme(themeId) {
  try {
    if (BOARD_THEMES[themeId]) {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeId)
    }
  } catch {
    // Ignore storage errors
  }
}

export function getThemeConfig(themeId) {
  return BOARD_THEMES[themeId] || BOARD_THEMES.obsidian
}
